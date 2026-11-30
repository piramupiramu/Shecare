import { Router, Response } from 'express';
import multer from 'multer';
import path from 'path';
import fs from 'fs';
import { query } from '../db/db';
import { authenticate, requireRole, AuthRequest } from '../middleware/auth';
import { config } from '../config';

const router = Router();

// Configure multer for photo uploads
if (!fs.existsSync(config.uploadDir)) {
  fs.mkdirSync(config.uploadDir, { recursive: true });
}

const storage = multer.diskStorage({
  destination: (_req, _file, cb) => {
    cb(null, config.uploadDir);
  },
  filename: (_req, file, cb) => {
    const ext = path.extname(file.originalname);
    const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1e9);
    cb(null, 'facility-' + uniqueSuffix + ext);
  }
});

const upload = multer({
  storage,
  limits: { fileSize: 5 * 1024 * 1024 }, // 5MB limit
  fileFilter: (_req, file, cb) => {
    const allowed = /jpeg|jpg|png|webp/;
    const extname = allowed.test(path.extname(file.originalname).toLowerCase());
    const mimetype = allowed.test(file.mimetype);
    if (extname && mimetype) {
      cb(null, true);
    } else {
      cb(new Error('Only images (jpeg, jpg, png, webp) are permitted.'));
    }
  }
});

// All routes require facility_owner or admin role
router.use(authenticate);
router.use(requireRole(['facility_owner', 'admin']));

// 1. Get Owner Facilities
router.get('/facilities', async (req: AuthRequest, res: Response) => {
  try {
    const ownerId = req.user!.id;
    const result = await query(
      `SELECT f.*, fc.name as category_name, fc.icon as category_icon,
              (SELECT fp.photo_url FROM facility_photos fp WHERE fp.facility_id = f.id ORDER BY fp.is_primary DESC, fp.id ASC LIMIT 1) as primary_photo
       FROM facilities f
       JOIN facility_categories fc ON f.category_id = fc.id
       WHERE f.owner_id = $1
       ORDER BY f.created_at DESC`,
      [ownerId]
    );

    const facilities = result.rows;
    const facilityIds = facilities.map((f) => f.id);
    let servicesMap: { [key: number]: any[] } = {};

    if (facilityIds.length > 0) {
      const placeholders = facilityIds.map((_, i) => `$${i + 1}`).join(',');
      const servicesResult = await query(
        `SELECT fs.facility_id, s.id as service_id, s.name, s.icon, fs.status, fs.last_updated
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
          icon: s.icon,
          status: s.status,
          lastUpdated: s.last_updated
        });
      });
    }

    res.json(
      facilities.map((f) => ({
        id: f.id,
        name: f.name,
        description: f.description,
        categoryId: f.category_id,
        categoryName: f.category_name,
        categoryIcon: f.category_icon,
        city: f.city,
        fullAddress: f.full_address,
        latitude: f.latitude,
        longitude: f.longitude,
        contactNumber: f.contact_number,
        operatingHours: f.operating_hours,
        status: f.status, // PENDING, APPROVED, REJECTED
        rejectionReason: f.rejection_reason,
        primaryPhoto: f.primary_photo || 'https://images.unsplash.com/photo-1584622650111-993a426fbf0a?auto=format&fit=crop&w=800&q=80',
        services: servicesMap[f.id] || [],
        createdAt: f.created_at,
        updatedAt: f.updated_at
      }))
    );
  } catch (err: any) {
    console.error('Owner facilities fetch error:', err);
    res.status(500).json({ error: 'Failed to retrieve owner facilities.' });
  }
});

// 2. Add New Facility (Status defaults to PENDING)
router.post('/facilities', upload.array('photos', 5), async (req: AuthRequest, res: Response) => {
  try {
    const ownerId = req.user!.id;
    const {
      name,
      description,
      categoryId,
      city,
      fullAddress,
      latitude,
      longitude,
      contactNumber,
      operatingHours,
      services, // stringified JSON array of { service_id, status }
      photoUrl
    } = req.body;

    if (!name || !categoryId || !city || !fullAddress || !latitude || !longitude) {
      res.status(400).json({ error: 'All essential facility fields (name, category, city, address, coordinates) are required.' });
      return;
    }

    const latNum = parseFloat(latitude);
    const lngNum = parseFloat(longitude);
    if (isNaN(latNum) || isNaN(lngNum)) {
      res.status(400).json({ error: 'Valid numerical latitude and longitude are required.' });
      return;
    }

    // Insert facility with status = PENDING
    const facilityRes = await query(
      `INSERT INTO facilities (
        owner_id, name, description, category_id, city, full_address, latitude, longitude,
        contact_number, operating_hours, status, is_demo
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, 'PENDING', 0)`,
      [
        ownerId,
        name.trim(),
        description ? description.trim() : '',
        parseInt(categoryId, 10),
        city.trim(),
        fullAddress.trim(),
        latNum,
        lngNum,
        contactNumber ? contactNumber.trim() : null,
        operatingHours ? operatingHours.trim() : '24/7'
      ]
    );

    const facilityId = facilityRes.rows[0].id;

    // Create facility_submissions entry
    await query(
      'INSERT INTO facility_submissions (facility_id, owner_id, status) VALUES ($1, $2, $3)',
      [facilityId, ownerId, 'PENDING']
    );

    // Photos handling
    let photosList: string[] = [];
    if (req.files && Array.isArray(req.files) && req.files.length > 0) {
      for (const file of req.files) {
        photosList.push(`/uploads/${file.filename}`);
      }
    } else if (photoUrl && typeof photoUrl === 'string' && photoUrl.trim()) {
      photosList.push(photoUrl.trim());
    } else {
      // Default placeholder photo
      photosList.push('https://images.unsplash.com/photo-1584622650111-993a426fbf0a?auto=format&fit=crop&w=800&q=80');
    }

    for (let i = 0; i < photosList.length; i++) {
      await query(
        'INSERT INTO facility_photos (facility_id, photo_url, is_primary) VALUES ($1, $2, $3)',
        [facilityId, photosList[i], i === 0 ? 1 : 0]
      );
    }

    // Services handling
    let parsedServices: any[] = [];
    if (typeof services === 'string') {
      try {
        parsedServices = JSON.parse(services);
      } catch (e) {
        parsedServices = [];
      }
    } else if (Array.isArray(services)) {
      parsedServices = services;
    }

    // If no services passed, default all 7 standard services with default statuses
    if (!parsedServices || parsedServices.length === 0) {
      const allServices = await query('SELECT id FROM services');
      parsedServices = allServices.rows.map((s) => ({ service_id: s.id, status: 'Available' }));
    }

    for (const s of parsedServices) {
      const serviceId = s.service_id || s.id;
      const status = s.status || 'Available';
      await query(
        'INSERT INTO facility_services (facility_id, service_id, status) VALUES ($1, $2, $3)',
        [facilityId, serviceId, status]
      );
    }

    res.status(201).json({
      message: 'Facility submitted successfully. It is now PENDING administrator verification.',
      facilityId,
      status: 'PENDING'
    });
  } catch (err: any) {
    console.error('Create facility error:', err);
    res.status(500).json({ error: 'Failed to create facility submission.' });
  }
});

// 3. Availability Updates
router.put('/facilities/:id/availability', async (req: AuthRequest, res: Response) => {
  try {
    const ownerId = req.user!.id;
    const facilityId = parseInt(req.params.id, 10);
    const { updates } = req.body; // Array of { serviceId: number, status: string }

    if (!updates || !Array.isArray(updates) || updates.length === 0) {
      res.status(400).json({ error: 'Updates must be a non-empty array of service availability records.' });
      return;
    }

    // Verify facility ownership (unless admin)
    const facilityCheck = await query('SELECT id, owner_id FROM facilities WHERE id = $1', [facilityId]);
    if (facilityCheck.rowCount === 0) {
      res.status(404).json({ error: 'Facility not found.' });
      return;
    }

    if (req.user!.role !== 'admin' && facilityCheck.rows[0].owner_id !== ownerId) {
      res.status(403).json({ error: 'You do not have authorization to update this facility.' });
      return;
    }

    const validStatuses = ['Available', 'Unavailable', 'Temporarily Unavailable', 'Under Maintenance', 'Unknown'];

    for (const update of updates) {
      const { serviceId, status } = update;
      if (!serviceId || !status || !validStatuses.includes(status)) {
        continue;
      }

      // Check current status
      const curr = await query(
        'SELECT status FROM facility_services WHERE facility_id = $1 AND service_id = $2',
        [facilityId, serviceId]
      );

      const prevStatus = curr.rowCount > 0 ? curr.rows[0].status : null;

      if (curr.rowCount > 0) {
        await query(
          "UPDATE facility_services SET status = $1, last_updated = datetime('now') WHERE facility_id = $2 AND service_id = $3",
          [status, facilityId, serviceId]
        );
      } else {
        await query(
          'INSERT INTO facility_services (facility_id, service_id, status) VALUES ($1, $2, $3)',
          [facilityId, serviceId, status]
        );
      }

      // Insert availability history
      await query(
        'INSERT INTO availability_history (facility_id, service_id, previous_status, new_status, updated_by) VALUES ($1, $2, $3, $4, $5)',
        [facilityId, serviceId, prevStatus, status, ownerId]
      );
    }

    // Update facility's updated_at
    await query("UPDATE facilities SET updated_at = datetime('now') WHERE id = $1", [facilityId]);

    res.json({ message: 'Service availability updated successfully.' });
  } catch (err: any) {
    console.error('Update availability error:', err);
    res.status(500).json({ error: 'Failed to update service availability.' });
  }
});

export default router;
