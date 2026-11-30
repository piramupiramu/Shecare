import { Router, Response } from 'express';
import { query } from '../db/db';
import { authenticate, requireRole, AuthRequest } from '../middleware/auth';

const router = Router();

// Protect all admin routes
router.use(authenticate);
router.use(requireRole(['admin']));

// 1. Get Pending Facilities
router.get('/pending-facilities', async (_req: AuthRequest, res: Response) => {
  try {
    const result = await query(
      `SELECT f.*, fc.name as category_name, fc.icon as category_icon,
              u.full_name as owner_name, u.phone as owner_phone, u.username as owner_username,
              fs.submitted_at
       FROM facilities f
       JOIN facility_categories fc ON f.category_id = fc.id
       LEFT JOIN users u ON f.owner_id = u.id
       LEFT JOIN facility_submissions fs ON f.id = fs.facility_id
       WHERE f.status = 'PENDING'
       ORDER BY f.created_at ASC`
    );

    const facilities = result.rows;
    const facilityIds = facilities.map((f) => f.id);
    let photosMap: { [key: number]: any[] } = {};
    let servicesMap: { [key: number]: any[] } = {};

    if (facilityIds.length > 0) {
      const placeholders = facilityIds.map((_, i) => `$${i + 1}`).join(',');

      // Photos
      const photosRes = await query(
        `SELECT facility_id, photo_url, is_primary FROM facility_photos WHERE facility_id IN (${placeholders})`,
        facilityIds
      );
      photosRes.rows.forEach((p) => {
        if (!photosMap[p.facility_id]) photosMap[p.facility_id] = [];
        photosMap[p.facility_id].push({ url: p.photo_url, isPrimary: Boolean(p.is_primary) });
      });

      // Services
      const servicesRes = await query(
        `SELECT fs.facility_id, s.id as service_id, s.name, s.icon, fs.status
         FROM facility_services fs
         JOIN services s ON fs.service_id = s.id
         WHERE fs.facility_id IN (${placeholders})`,
        facilityIds
      );
      servicesRes.rows.forEach((s) => {
        if (!servicesMap[s.facility_id]) servicesMap[s.facility_id] = [];
        servicesMap[s.facility_id].push({
          id: s.service_id,
          name: s.name,
          icon: s.icon,
          status: s.status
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
        status: f.status,
        owner: {
          id: f.owner_id,
          name: f.owner_name,
          username: f.owner_username,
          phone: f.owner_phone
        },
        photos: photosMap[f.id] || [],
        services: servicesMap[f.id] || [],
        submittedAt: f.submitted_at || f.created_at
      }))
    );
  } catch (err: any) {
    console.error('Pending facilities error:', err);
    res.status(500).json({ error: 'Failed to fetch pending facilities.' });
  }
});

// 2. Approve Facility
router.post('/facilities/:id/approve', async (req: AuthRequest, res: Response) => {
  try {
    const adminId = req.user!.id;
    const facilityId = parseInt(req.params.id, 10);

    const facilityCheck = await query('SELECT * FROM facilities WHERE id = $1', [facilityId]);
    if (facilityCheck.rowCount === 0) {
      res.status(404).json({ error: 'Facility not found.' });
      return;
    }

    const facility = facilityCheck.rows[0];

    // Transaction-like sequential execution
    await query("UPDATE facilities SET status = 'APPROVED', rejection_reason = NULL, updated_at = datetime('now') WHERE id = $1", [facilityId]);

    await query(
      "UPDATE facility_submissions SET status = 'APPROVED', reviewed_at = datetime('now'), reviewed_by = $1 WHERE facility_id = $2",
      [adminId, facilityId]
    );

    // Audit log
    await query(
      'INSERT INTO admin_actions (admin_id, action_type, target_type, target_id, details) VALUES ($1, $2, $3, $4, $5)',
      [adminId, 'APPROVE_FACILITY', 'facility', facilityId, JSON.stringify({ name: facility.name, city: facility.city })]
    );

    // Notify owner if present
    if (facility.owner_id) {
      await query(
        'INSERT INTO notifications (user_id, title, message, type) VALUES ($1, $2, $3, $4)',
        [
          facility.owner_id,
          'Facility Approved!',
          `Your facility "${facility.name}" has been verified and approved by the admin. It is now live on the public map.`,
          'SUCCESS'
        ]
      );
    }

    res.json({
      message: `Facility "${facility.name}" approved successfully and is now active on the public map.`,
      status: 'APPROVED'
    });
  } catch (err: any) {
    console.error('Approve error:', err);
    res.status(500).json({ error: 'Failed to approve facility.' });
  }
});

// 3. Reject Facility
router.post('/facilities/:id/reject', async (req: AuthRequest, res: Response) => {
  try {
    const adminId = req.user!.id;
    const facilityId = parseInt(req.params.id, 10);
    const { reason } = req.body;

    if (!reason || !reason.trim()) {
      res.status(400).json({ error: 'A valid rejection reason must be provided.' });
      return;
    }

    const facilityCheck = await query('SELECT * FROM facilities WHERE id = $1', [facilityId]);
    if (facilityCheck.rowCount === 0) {
      res.status(404).json({ error: 'Facility not found.' });
      return;
    }

    const facility = facilityCheck.rows[0];

    await query(
      "UPDATE facilities SET status = 'REJECTED', rejection_reason = $1, updated_at = datetime('now') WHERE id = $2",
      [reason.trim(), facilityId]
    );

    await query(
      "UPDATE facility_submissions SET status = 'REJECTED', review_notes = $1, reviewed_at = datetime('now'), reviewed_by = $2 WHERE facility_id = $3",
      [reason.trim(), adminId, facilityId]
    );

    // Audit log
    await query(
      'INSERT INTO admin_actions (admin_id, action_type, target_type, target_id, details) VALUES ($1, $2, $3, $4, $5)',
      [adminId, 'REJECT_FACILITY', 'facility', facilityId, JSON.stringify({ name: facility.name, reason: reason.trim() })]
    );

    // Notify owner
    if (facility.owner_id) {
      await query(
        'INSERT INTO notifications (user_id, title, message, type) VALUES ($1, $2, $3, $4)',
        [
          facility.owner_id,
          'Facility Submission Declined',
          `Your facility "${facility.name}" submission was rejected. Reason: ${reason.trim()}`,
          'WARNING'
        ]
      );
    }

    res.json({
      message: `Facility "${facility.name}" rejected. Reason recorded.`,
      status: 'REJECTED',
      rejectionReason: reason.trim()
    });
  } catch (err: any) {
    console.error('Reject error:', err);
    res.status(500).json({ error: 'Failed to reject facility.' });
  }
});

// 4. Get Approved Facilities List
router.get('/approved-facilities', async (_req: AuthRequest, res: Response) => {
  try {
    const result = await query(
      `SELECT f.*, fc.name as category_name, fc.icon as category_icon,
              u.full_name as owner_name, u.username as owner_username,
              (SELECT COUNT(*) FROM reviews r WHERE r.facility_id = f.id) as review_count,
              (SELECT AVG(r.rating) FROM reviews r WHERE r.facility_id = f.id) as avg_rating
       FROM facilities f
       JOIN facility_categories fc ON f.category_id = fc.id
       LEFT JOIN users u ON f.owner_id = u.id
       WHERE f.status = 'APPROVED'
       ORDER BY f.updated_at DESC`
    );

    res.json(result.rows);
  } catch (err: any) {
    res.status(500).json({ error: 'Failed to retrieve approved facilities.' });
  }
});

// 5. Facility Owners List
router.get('/owners', async (_req: AuthRequest, res: Response) => {
  try {
    const result = await query(
      `SELECT u.id, u.username, u.full_name, u.phone, u.created_at,
              COUNT(f.id) as total_facilities,
              SUM(CASE WHEN f.status = 'APPROVED' THEN 1 ELSE 0 END) as approved_count,
              SUM(CASE WHEN f.status = 'PENDING' THEN 1 ELSE 0 END) as pending_count
       FROM users u
       LEFT JOIN facilities f ON u.id = f.owner_id
       WHERE u.role_id = 2
       GROUP BY u.id, u.username, u.full_name, u.phone, u.created_at
       ORDER BY total_facilities DESC`
    );

    res.json(result.rows);
  } catch (err: any) {
    res.status(500).json({ error: 'Failed to retrieve facility owners.' });
  }
});

// 6. Reports & Monitoring
router.get('/reports', async (_req: AuthRequest, res: Response) => {
  try {
    const result = await query(
      `SELECT rep.*, f.name as facility_name, f.city as facility_city, u.full_name as reporter_name
       FROM reports rep
       JOIN facilities f ON rep.facility_id = f.id
       JOIN users u ON rep.user_id = u.id
       ORDER BY rep.created_at DESC`
    );
    res.json(result.rows);
  } catch (err: any) {
    res.status(500).json({ error: 'Failed to retrieve reports.' });
  }
});

// 7. Audit Logs
router.get('/audit-logs', async (_req: AuthRequest, res: Response) => {
  try {
    const result = await query(
      `SELECT aa.*, u.full_name as admin_name
       FROM admin_actions aa
       JOIN users u ON aa.admin_id = u.id
       ORDER BY aa.created_at DESC
       LIMIT 50`
    );
    res.json(result.rows);
  } catch (err: any) {
    res.status(500).json({ error: 'Failed to retrieve audit logs.' });
  }
});

export default router;
