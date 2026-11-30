import bcrypt from 'bcryptjs';
import { query, initDb } from './db';

export async function seedDatabase(): Promise<void> {
  console.log('Seeding SheCare database...');

  // 1. Roles
  const roles = [
    { id: 1, name: 'user', description: 'General public user seeking menstrual care facilities' },
    { id: 2, name: 'facility_owner', description: 'Facility owner managing and updating facilities' },
    { id: 3, name: 'admin', description: 'Platform administrator with verification and governance authority' }
  ];

  for (const r of roles) {
    const existing = await query('SELECT id FROM roles WHERE id = $1 OR name = $2', [r.id, r.name]);
    if (existing.rowCount === 0) {
      await query('INSERT INTO roles (id, name, description) VALUES ($1, $2, $3)', [r.id, r.name, r.description]);
    }
  }

  // 2. Users with hashed passwords
  // Passwords: User@123, Owner@123, Admin@123
  const userHash = bcrypt.hashSync('User@123', 10);
  const ownerHash = bcrypt.hashSync('Owner@123', 10);
  const adminHash = bcrypt.hashSync('Admin@123', 10);

  const users = [
    { username: 'shecare_user', hash: userHash, name: 'Ananya Sharma', phone: '+91 98765 43210', role_id: 1 },
    { username: 'shecare_owner', hash: ownerHash, name: 'Kavitha Ramasamy', phone: '+91 94432 10987', role_id: 2 },
    { username: 'shecare_admin', hash: adminHash, name: 'Dr. Meera Sundaram', phone: '+91 91234 56789', role_id: 3 }
  ];

  for (const u of users) {
    const existing = await query('SELECT id FROM users WHERE username = $1', [u.username]);
    if (existing.rowCount === 0) {
      await query(
        'INSERT INTO users (username, password_hash, full_name, phone, role_id) VALUES ($1, $2, $3, $4, $5)',
        [u.username, u.hash, u.name, u.phone, u.role_id]
      );
    }
  }

  // 3. Facility Categories
  const categories = [
    { id: 1, code: 'restroom', name: 'Restrooms', icon: 'toilet', description: 'Women-friendly, clean, private restrooms' },
    { id: 2, code: 'products', name: 'Menstrual Products', icon: 'shopping-bag', description: 'Sanitary napkin dispensers, pads, tampons & cups' },
    { id: 3, code: 'water', name: 'Water Facilities', icon: 'droplet', description: 'Continuous clean running water & wash basins' },
    { id: 4, code: 'hygiene', name: 'Hygiene Facilities', icon: 'sparkles', description: 'Sanitizer, soap, disinfectant wipes & wash stations' },
    { id: 5, code: 'disposal', name: 'Disposal Facilities', icon: 'trash-2', description: 'Electric incinerators & hygienic pedal bins' },
    { id: 6, code: 'healthcare', name: 'Healthcare Facilities', icon: 'heart-pulse', description: 'Primary health centers, first-aid & medical assistance' },
    { id: 7, code: 'support', name: 'Menstrual Support Services', icon: 'users', description: 'Counseling, educational kiosks & emergency aid' }
  ];

  for (const c of categories) {
    const existing = await query('SELECT id FROM facility_categories WHERE id = $1', [c.id]);
    if (existing.rowCount === 0) {
      await query('INSERT INTO facility_categories (id, code, name, icon, description) VALUES ($1, $2, $3, $4, $5)', [
        c.id, c.code, c.name, c.icon, c.description
      ]);
    }
  }

  // 4. Services
  const services = [
    { id: 1, code: 'restroom', name: 'Restrooms', icon: 'toilet', description: 'Clean private sanitary restrooms' },
    { id: 2, code: 'products', name: 'Menstrual Products', icon: 'package', description: 'Sanitary pads / emergency supply available' },
    { id: 3, code: 'water', name: 'Water Supply', icon: 'droplets', description: 'Clean running water with faucets' },
    { id: 4, code: 'hygiene', name: 'Hygiene Station', icon: 'sparkles', description: 'Handwash, antibacterial soap & sanitizer' },
    { id: 5, code: 'disposal', name: 'Safe Disposal', icon: 'trash-2', description: 'Eco-friendly incinerator or touchless disposal bin' },
    { id: 6, code: 'healthcare', name: 'Healthcare Aid', icon: 'heart-pulse', description: 'Basic pain relief, nurse or first-aid' },
    { id: 7, code: 'support', name: 'Emergency Support', icon: 'users', description: 'Emergency helpline, guidance or assistance' }
  ];

  for (const s of services) {
    const existing = await query('SELECT id FROM services WHERE id = $1', [s.id]);
    if (existing.rowCount === 0) {
      await query('INSERT INTO services (id, code, name, icon, description) VALUES ($1, $2, $3, $4, $5)', [
        s.id, s.code, s.name, s.icon, s.description
      ]);
    }
  }

  // 5. Demonstration Facilities (Tamil Nadu coverage)
  const demoFacilities = [
    {
      name: 'SheCare Pink Restroom & Hygiene Center - Gandhipuram',
      description: 'Dedicated women comfort hub with automated sanitary pad dispenser, electric incinerator and clean washrooms.',
      category_id: 1,
      city: 'Coimbatore',
      full_address: 'Gandhipuram Central Bus Stand Complex, Cross Cut Road, Coimbatore, Tamil Nadu 641012',
      latitude: 11.0168,
      longitude: 76.9558,
      contact_number: '+91 422 252 0101',
      operating_hours: '05:00 AM - 11:00 PM',
      status: 'APPROVED',
      is_demo: 1,
      services: [
        { service_id: 1, status: 'Available' },
        { service_id: 2, status: 'Available' },
        { service_id: 3, status: 'Available' },
        { service_id: 4, status: 'Available' },
        { service_id: 5, status: 'Available' },
        { service_id: 6, status: 'Temporarily Unavailable' },
        { service_id: 7, status: 'Available' }
      ],
      photo: 'https://images.unsplash.com/photo-1584622650111-993a426fbf0a?auto=format&fit=crop&w=800&q=80'
    },
    {
      name: 'Women Wellness & Menstrual Aid Hub - RS Puram',
      description: 'Modern healthcare & menstrual product dispensary operated with eco-friendly disposal incinerators.',
      category_id: 2,
      city: 'Coimbatore',
      full_address: 'Diwan Bahadur Road, Near Post Office, RS Puram, Coimbatore, Tamil Nadu 641002',
      latitude: 11.0086,
      longitude: 76.9485,
      contact_number: '+91 422 247 8899',
      operating_hours: '24/7',
      status: 'APPROVED',
      is_demo: 1,
      services: [
        { service_id: 1, status: 'Available' },
        { service_id: 2, status: 'Available' },
        { service_id: 3, status: 'Available' },
        { service_id: 4, status: 'Available' },
        { service_id: 5, status: 'Available' },
        { service_id: 6, status: 'Available' },
        { service_id: 7, status: 'Available' }
      ],
      photo: 'https://images.unsplash.com/photo-1519494026892-80bbd2d6fd0d?auto=format&fit=crop&w=800&q=80'
    },
    {
      name: 'Coimbatore Junction Women Care Pod',
      description: 'Transit passenger menstrual care facility with contactless pad vending machines and hygiene cubicles.',
      category_id: 1,
      city: 'Coimbatore',
      full_address: 'Platform 1 A, Coimbatore Railway Junction, State Bank Road, Coimbatore, Tamil Nadu 641018',
      latitude: 10.9984,
      longitude: 76.9632,
      contact_number: '+91 422 230 0812',
      operating_hours: '24/7',
      status: 'APPROVED',
      is_demo: 1,
      services: [
        { service_id: 1, status: 'Available' },
        { service_id: 2, status: 'Unavailable' },
        { service_id: 3, status: 'Available' },
        { service_id: 4, status: 'Available' },
        { service_id: 5, status: 'Available' },
        { service_id: 6, status: 'Under Maintenance' },
        { service_id: 7, status: 'Available' }
      ],
      photo: 'https://images.unsplash.com/photo-1527613426441-4da17471b66d?auto=format&fit=crop&w=800&q=80'
    },
    {
      name: 'Chennai Central Pink Comfort Lounge',
      description: 'High-standard women wellness lounge featuring private sanitary facilities, clean running water, and mother-care amenities.',
      category_id: 1,
      city: 'Chennai',
      full_address: 'Puratchi Thalaivar Dr. M.G. Ramachandran Central Railway Station, Kannappar Thidal, Chennai 600003',
      latitude: 13.0827,
      longitude: 80.2707,
      contact_number: '+91 44 2535 7390',
      operating_hours: '24/7',
      status: 'APPROVED',
      is_demo: 1,
      services: [
        { service_id: 1, status: 'Available' },
        { service_id: 2, status: 'Available' },
        { service_id: 3, status: 'Available' },
        { service_id: 4, status: 'Available' },
        { service_id: 5, status: 'Available' },
        { service_id: 6, status: 'Available' },
        { service_id: 7, status: 'Available' }
      ],
      photo: 'https://images.unsplash.com/photo-1584622650111-993a426fbf0a?auto=format&fit=crop&w=800&q=80'
    },
    {
      name: 'T. Nagar Smart Women Restroom & Pad Dispenser',
      description: 'Smart municipal restroom facility with sanitary napkin vending machine, liquid soap dispenser, and safe disposal.',
      category_id: 2,
      city: 'Chennai',
      full_address: 'South Usman Road, Near Panagal Park, T. Nagar, Chennai, Tamil Nadu 600017',
      latitude: 13.0418,
      longitude: 80.2341,
      contact_number: '+91 44 2434 1122',
      operating_hours: '06:00 AM - 10:00 PM',
      status: 'APPROVED',
      is_demo: 1,
      services: [
        { service_id: 1, status: 'Available' },
        { service_id: 2, status: 'Available' },
        { service_id: 3, status: 'Available' },
        { service_id: 4, status: 'Available' },
        { service_id: 5, status: 'Available' },
        { service_id: 6, status: 'Unavailable' },
        { service_id: 7, status: 'Available' }
      ],
      photo: 'https://images.unsplash.com/photo-1519494026892-80bbd2d6fd0d?auto=format&fit=crop&w=800&q=80'
    },
    {
      name: 'Madurai Meenakshi Care Restroom & Water Kiosk',
      description: 'Heritage area clean comfort facility with free drinking water, wash counters, and sanitary essentials.',
      category_id: 3,
      city: 'Madurai',
      full_address: 'West Tower Street, Near Temple Gate 3, Madurai, Tamil Nadu 625001',
      latitude: 9.9195,
      longitude: 78.1193,
      contact_number: '+91 452 234 4455',
      operating_hours: '05:30 AM - 10:00 PM',
      status: 'APPROVED',
      is_demo: 1,
      services: [
        { service_id: 1, status: 'Available' },
        { service_id: 2, status: 'Available' },
        { service_id: 3, status: 'Available' },
        { service_id: 4, status: 'Available' },
        { service_id: 5, status: 'Available' },
        { service_id: 6, status: 'Unavailable' },
        { service_id: 7, status: 'Available' }
      ],
      photo: 'https://images.unsplash.com/photo-1584622650111-993a426fbf0a?auto=format&fit=crop&w=800&q=80'
    },
    {
      name: 'Salem Old Bus Stand Women Sanitary Hub',
      description: 'Central transit hygiene facility with dedicated sanitary pad dispensary and bio-digester incinerator.',
      category_id: 1,
      city: 'Salem',
      full_address: 'Old Bus Stand Premises, Fort Main Road, Salem, Tamil Nadu 636001',
      latitude: 11.6643,
      longitude: 78.1460,
      contact_number: '+91 427 221 1122',
      operating_hours: '05:00 AM - 11:30 PM',
      status: 'APPROVED',
      is_demo: 1,
      services: [
        { service_id: 1, status: 'Available' },
        { service_id: 2, status: 'Available' },
        { service_id: 3, status: 'Available' },
        { service_id: 4, status: 'Available' },
        { service_id: 5, status: 'Available' },
        { service_id: 6, status: 'Temporarily Unavailable' },
        { service_id: 7, status: 'Available' }
      ],
      photo: 'https://images.unsplash.com/photo-1527613426441-4da17471b66d?auto=format&fit=crop&w=800&q=80'
    },
    {
      name: 'Trichy Central Junction Women Care Center',
      description: '24-hour women comfort and hygiene station equipped with sanitary supplies, incinerators and medical first-aid.',
      category_id: 6,
      city: 'Tiruchirappalli',
      full_address: 'Railway Junction Main Gate, Bharathiyar Salai, Tiruchirappalli, Tamil Nadu 620001',
      latitude: 10.7905,
      longitude: 78.6946,
      contact_number: '+91 431 246 0525',
      operating_hours: '24/7',
      status: 'APPROVED',
      is_demo: 1,
      services: [
        { service_id: 1, status: 'Available' },
        { service_id: 2, status: 'Available' },
        { service_id: 3, status: 'Available' },
        { service_id: 4, status: 'Available' },
        { service_id: 5, status: 'Available' },
        { service_id: 6, status: 'Available' },
        { service_id: 7, status: 'Available' }
      ],
      photo: 'https://images.unsplash.com/photo-1519494026892-80bbd2d6fd0d?auto=format&fit=crop&w=800&q=80'
    }
  ];

  for (const f of demoFacilities) {
    const existing = await query('SELECT id FROM facilities WHERE name = $1', [f.name]);
    let facilityId: number;

    if (existing.rowCount === 0) {
      const res = await query(
        `INSERT INTO facilities (
          name, description, category_id, city, full_address, latitude, longitude,
          contact_number, operating_hours, status, is_demo
        ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)`,
        [
          f.name, f.description, f.category_id, f.city, f.full_address,
          f.latitude, f.longitude, f.contact_number, f.operating_hours,
          f.status, f.is_demo
        ]
      );
      facilityId = res.rows[0]?.id;
    } else {
      facilityId = existing.rows[0].id;
    }

    if (facilityId) {
      // Photo
      const photoExisting = await query('SELECT id FROM facility_photos WHERE facility_id = $1', [facilityId]);
      if (photoExisting.rowCount === 0) {
        await query('INSERT INTO facility_photos (facility_id, photo_url, is_primary) VALUES ($1, $2, 1)', [
          facilityId, f.photo
        ]);
      }

      // Services
      for (const s of f.services) {
        const sExisting = await query(
          'SELECT id FROM facility_services WHERE facility_id = $1 AND service_id = $2',
          [facilityId, s.service_id]
        );
        if (sExisting.rowCount === 0) {
          await query(
            'INSERT INTO facility_services (facility_id, service_id, status) VALUES ($1, $2, $3)',
            [facilityId, s.service_id, s.status]
          );
        }
      }
    }
  }

  console.log('Database seeded successfully with demo facilities and credentials.');
}

if (require.main === module) {
  initDb()
    .then(() => seedDatabase())
    .then(() => {
      console.log('Seed completed.');
      process.exit(0);
    })
    .catch((err) => {
      console.error('Seed error:', err);
      process.exit(1);
    });
}
