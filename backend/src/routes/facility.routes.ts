import { Router, Request, Response } from 'express';
import { query } from '../db/db';
import { authenticate, AuthRequest } from '../middleware/auth';

const router = Router();

// Haversine formula to compute great-circle distance between two points in km
function calculateHaversineDistance(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const R = 6371; // Earth's radius in kilometers
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLon = ((lon2 - lon1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLon / 2) *
      Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return parseFloat((R * c).toFixed(2));
}

// Tamil Nadu key cities
const TAMIL_NADU_CITIES = [
  { name: 'Coimbatore', latitude: 11.0168, longitude: 76.9558 },
  { name: 'Chennai', latitude: 13.0827, longitude: 80.2707 },
  { name: 'Madurai', latitude: 9.9252, longitude: 78.1198 },
  { name: 'Salem', latitude: 11.6643, longitude: 78.1460 },
  { name: 'Tiruppur', latitude: 11.1085, longitude: 77.3411 },
  { name: 'Erode', latitude: 11.3410, longitude: 77.7172 },
  { name: 'Tiruchirappalli', latitude: 10.7905, longitude: 78.7047 },
  { name: 'Vellore', latitude: 12.9165, longitude: 79.1325 },
  { name: 'Thanjavur', latitude: 10.7870, longitude: 79.1378 },
  { name: 'Tirunelveli', latitude: 8.7139, longitude: 77.7567 }
];

// 1. Get Categories
router.get('/categories', async (_req: Request, res: Response) => {
  try {
    const result = await query('SELECT * FROM facility_categories ORDER BY id ASC');
    res.json(result.rows);
  } catch (err) {
    res.status(500).json({ error: 'Failed to fetch categories' });
  }
});

// 2. Get Services
router.get('/services', async (_req: Request, res: Response) => {
  try {
    const result = await query('SELECT * FROM services ORDER BY id ASC');
    res.json(result.rows);
  } catch (err) {
    res.status(500).json({ error: 'Failed to fetch services' });
  }
});

// 3. Get Cities
router.get('/cities', (_req: Request, res: Response) => {
  res.json(TAMIL_NADU_CITIES);
});

// 4. Nearby Facilities Discovery
router.get('/nearby', async (req: Request, res: Response) => {
  try {
    const lat = parseFloat(req.query.lat as string);
    const lng = parseFloat(req.query.lng as string);
    const radius = parseFloat((req.query.radius as string) || '10'); // km, default 10
    const categoryId = req.query.category ? parseInt(req.query.category as string, 10) : null;
    const city = req.query.city as string;
    const search = req.query.search ? (req.query.search as string).toLowerCase().trim() : null;

    let baseSql = `
      SELECT f.*, fc.name as category_name, fc.code as category_code, fc.icon as category_icon,
             COALESCE((SELECT AVG(r.rating) FROM reviews r WHERE r.facility_id = f.id), 0) as avg_rating,
             (SELECT COUNT(*) FROM reviews r WHERE r.facility_id = f.id) as review_count,
             (SELECT fp.photo_url FROM facility_photos fp WHERE fp.facility_id = f.id ORDER BY fp.is_primary DESC, fp.id ASC LIMIT 1) as primary_photo
      FROM facilities f
      JOIN facility_categories fc ON f.category_id = fc.id
      WHERE f.status = 'APPROVED'
    `;

    const params: any[] = [];
    let paramIndex = 1;

    if (categoryId) {
      baseSql += ` AND f.category_id = $${paramIndex++}`;
      params.push(categoryId);
    }

    if (city) {
      baseSql += ` AND LOWER(f.city) = LOWER($${paramIndex++})`;
      params.push(city);
    }

    if (search) {
      baseSql += ` AND (LOWER(f.name) LIKE $${paramIndex} OR LOWER(f.full_address) LIKE $${paramIndex} OR LOWER(f.city) LIKE $${paramIndex})`;
      params.push(`%${search}%`);
      paramIndex++;
    }

    const result = await query(baseSql, params);
    let facilities = result.rows;

    // Fetch services for each facility
    const facilityIds = facilities.map((f) => f.id);
    let servicesMap: { [key: number]: any[] } = {};

    if (facilityIds.length > 0) {
      const placeholders = facilityIds.map((_, i) => `$${i + 1}`).join(',');
      const servicesResult = await query(
        `SELECT fs.facility_id, s.id as service_id, s.name, s.code, s.icon, fs.status, fs.last_updated
         FROM facility_services fs
         JOIN services s ON fs.service_id = s.id
         WHERE fs.facility_id IN (${placeholders})`,
        facilityIds
      );

      servicesResult.rows.forEach((s) => {
        if (!servicesMap[s.facility_id]) servicesMap[s.facility_id] = [];
        servicesMap[s.facility_id].push({
          id: s.service_id,
          name: s.name,
          code: s.code,
          icon: s.icon,
          status: s.status,
          lastUpdated: s.last_updated
        });
      });
    }

    // Attach services and compute distance
    facilities = facilities.map((f) => {
      let distance = 0;
      if (!isNaN(lat) && !isNaN(lng)) {
        distance = calculateHaversineDistance(lat, lng, f.latitude, f.longitude);
      }
      return {
        id: f.id,
        name: f.name,
        description: f.description,
        categoryId: f.category_id,
        categoryName: f.category_name,
        categoryCode: f.category_code,
        categoryIcon: f.category_icon,
        city: f.city,
        fullAddress: f.full_address,
        latitude: f.latitude,
        longitude: f.longitude,
        contactNumber: f.contact_number,
        operatingHours: f.operating_hours,
        status: f.status,
        isDemo: Boolean(f.is_demo),
        distanceKm: distance,
        avgRating: parseFloat((f.avg_rating || 0).toFixed(1)),
        reviewCount: parseInt(f.review_count || 0, 10),
        primaryPhoto: f.primary_photo || 'https://images.unsplash.com/photo-1584622650111-993a426fbf0a?auto=format&fit=crop&w=800&q=80',
        services: servicesMap[f.id] || [],
        createdAt: f.created_at,
        updatedAt: f.updated_at
      };
    });

    // Filter by radius if valid coordinates are supplied
    if (!isNaN(lat) && !isNaN(lng)) {
      facilities = facilities.filter((f) => f.distanceKm <= radius);
      facilities.sort((a, b) => a.distanceKm - b.distanceKm);
    } else {
      facilities.sort((a, b) => a.name.localeCompare(b.name));
    }

    res.json({
      count: facilities.length,
      radiusKm: radius,
      userLocation: !isNaN(lat) && !isNaN(lng) ? { lat, lng } : null,
      facilities
    });
  } catch (err: any) {
    console.error('Nearby error:', err);
    res.status(500).json({ error: 'Failed to retrieve nearby facilities.' });
  }
});

// 5. Facility Details
router.get('/:id', async (req: Request, res: Response) => {
  try {
    const id = parseInt(req.params.id, 10);
    const facilityRes = await query(
      `SELECT f.*, fc.name as category_name, fc.code as category_code, fc.icon as category_icon,
              COALESCE((SELECT AVG(r.rating) FROM reviews r WHERE r.facility_id = f.id), 0) as avg_rating,
              (SELECT COUNT(*) FROM reviews r WHERE r.facility_id = f.id) as review_count
       FROM facilities f
       JOIN facility_categories fc ON f.category_id = fc.id
       WHERE f.id = $1`,
      [id]
    );

    if (facilityRes.rowCount === 0) {
      res.status(404).json({ error: 'Facility not found' });
      return;
    }

    const f = facilityRes.rows[0];

    // Photos
    const photosRes = await query(
      'SELECT id, photo_url, is_primary FROM facility_photos WHERE facility_id = $1 ORDER BY is_primary DESC',
      [id]
    );

    // Services
    const servicesRes = await query(
      `SELECT s.id, s.name, s.code, s.icon, fs.status, fs.last_updated
       FROM facility_services fs
       JOIN services s ON fs.service_id = s.id
       WHERE fs.facility_id = $1
       ORDER BY s.id ASC`,
      [id]
    );

    // Genuine reviews
    const reviewsRes = await query(
      `SELECT r.id, r.rating, r.cleanliness_rating, r.privacy_rating, r.comment, r.created_at, u.full_name as user_name
       FROM reviews r
       JOIN users u ON r.user_id = u.id
       WHERE r.facility_id = $1
       ORDER BY r.created_at DESC`,
      [id]
    );

    res.json({
      id: f.id,
      name: f.name,
      description: f.description,
      category: {
        id: f.category_id,
        name: f.category_name,
        code: f.category_code,
        icon: f.category_icon
      },
      city: f.city,
      fullAddress: f.full_address,
      latitude: f.latitude,
      longitude: f.longitude,
      contactNumber: f.contact_number,
      operatingHours: f.operating_hours,
      status: f.status,
      rejectionReason: f.rejection_reason,
      isDemo: Boolean(f.is_demo),
      avgRating: parseFloat((f.avg_rating || 0).toFixed(1)),
      reviewCount: parseInt(f.review_count || 0, 10),
      photos: photosRes.rows.map((p) => ({ id: p.id, url: p.photo_url, isPrimary: Boolean(p.is_primary) })),
      services: servicesRes.rows.map((s) => ({
        id: s.id,
        name: s.name,
        code: s.code,
        icon: s.icon,
        status: s.status,
        lastUpdated: s.last_updated
      })),
      reviews: reviewsRes.rows.map((r) => ({
        id: r.id,
        userName: r.user_name,
        rating: r.rating,
        cleanlinessRating: r.cleanliness_rating,
        privacyRating: r.privacy_rating,
        comment: r.comment,
        createdAt: r.created_at
      })),
      createdAt: f.created_at,
      updatedAt: f.updated_at
    });
  } catch (err: any) {
    console.error('Facility detail error:', err);
    res.status(500).json({ error: 'Failed to retrieve facility details.' });
  }
});

// 6. Write Review (genuine reviews)
router.post('/:id/reviews', authenticate, async (req: AuthRequest, res: Response) => {
  try {
    const facilityId = parseInt(req.params.id, 10);
    const { rating, comment, cleanlinessRating, privacyRating } = req.body;

    if (!rating || rating < 1 || rating > 5) {
      res.status(400).json({ error: 'Rating must be an integer between 1 and 5.' });
      return;
    }

    await query(
      `INSERT INTO reviews (facility_id, user_id, rating, cleanliness_rating, privacy_rating, comment)
       VALUES ($1, $2, $3, $4, $5, $6)`,
      [
        facilityId,
        req.user!.id,
        rating,
        cleanlinessRating || rating,
        privacyRating || rating,
        comment ? comment.trim() : ''
      ]
    );

    res.status(201).json({ message: 'Review submitted successfully.' });
  } catch (err: any) {
    res.status(500).json({ error: 'Failed to submit review.' });
  }
});

// 7. Save / Unsave facility
router.post('/:id/save', authenticate, async (req: AuthRequest, res: Response) => {
  try {
    const facilityId = parseInt(req.params.id, 10);
    const userId = req.user!.id;

    const existing = await query('SELECT id FROM saved_facilities WHERE user_id = $1 AND facility_id = $2', [
      userId,
      facilityId
    ]);

    if (existing.rowCount > 0) {
      await query('DELETE FROM saved_facilities WHERE user_id = $1 AND facility_id = $2', [userId, facilityId]);
      res.json({ saved: false, message: 'Facility removed from saved items.' });
    } else {
      await query('INSERT INTO saved_facilities (user_id, facility_id) VALUES ($1, $2)', [userId, facilityId]);
      res.json({ saved: true, message: 'Facility saved successfully.' });
    }
  } catch (err) {
    res.status(500).json({ error: 'Failed to toggle save state.' });
  }
});

// 8. User's saved facilities
router.get('/saved/list', authenticate, async (req: AuthRequest, res: Response) => {
  try {
    const userId = req.user!.id;
    const result = await query(
      `SELECT f.*, fc.name as category_name, fc.icon as category_icon,
              COALESCE((SELECT AVG(r.rating) FROM reviews r WHERE r.facility_id = f.id), 0) as avg_rating,
              (SELECT fp.photo_url FROM facility_photos fp WHERE fp.facility_id = f.id ORDER BY fp.is_primary DESC, fp.id ASC LIMIT 1) as primary_photo
       FROM saved_facilities sf
       JOIN facilities f ON sf.facility_id = f.id
       JOIN facility_categories fc ON f.category_id = fc.id
       WHERE sf.user_id = $1
       ORDER BY sf.saved_at DESC`,
      [userId]
    );

    res.json(
      result.rows.map((f) => ({
        id: f.id,
        name: f.name,
        description: f.description,
        categoryName: f.category_name,
        categoryIcon: f.category_icon,
        city: f.city,
        fullAddress: f.full_address,
        latitude: f.latitude,
        longitude: f.longitude,
        avgRating: parseFloat((f.avg_rating || 0).toFixed(1)),
        primaryPhoto: f.primary_photo || 'https://images.unsplash.com/photo-1584622650111-993a426fbf0a?auto=format&fit=crop&w=800&q=80',
        status: f.status,
        isDemo: Boolean(f.is_demo)
      }))
    );
  } catch (err) {
    res.status(500).json({ error: 'Failed to fetch saved facilities.' });
  }
});

// 9. Report facility
router.post('/:id/report', authenticate, async (req: AuthRequest, res: Response) => {
  try {
    const facilityId = parseInt(req.params.id, 10);
    const { issueType, description } = req.body;

    if (!issueType || !description) {
      res.status(400).json({ error: 'Issue type and description are required.' });
      return;
    }

    await query(
      'INSERT INTO reports (facility_id, user_id, issue_type, description) VALUES ($1, $2, $3, $4)',
      [facilityId, req.user!.id, issueType, description]
    );

    res.status(201).json({ message: 'Report submitted. Our moderation team will investigate.' });
  } catch (err) {
    res.status(500).json({ error: 'Failed to submit report.' });
  }
});

export default router;
