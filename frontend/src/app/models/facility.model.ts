export type ServiceAvailability =
  | 'Available'
  | 'Unavailable'
  | 'Temporarily Unavailable'
  | 'Under Maintenance'
  | 'Unknown';

export interface FacilityService {
  id: number;
  name: string;
  code?: string;
  icon?: string;
  status: ServiceAvailability;
  lastUpdated?: string;
}

export interface FacilityPhoto {
  id: number;
  url: string;
  isPrimary: boolean;
}

export interface FacilityReview {
  id: number;
  userName: string;
  rating: number;
  cleanlinessRating?: number;
  privacyRating?: number;
  comment?: string;
  createdAt: string;
}

export interface FacilityCategory {
  id: number;
  code: string;
  name: string;
  icon: string;
  description?: string;
}

export interface Facility {
  id: number;
  name: string;
  description?: string;
  categoryId: number;
  categoryName?: string;
  categoryCode?: string;
  categoryIcon?: string;
  category?: {
    id: number;
    name: string;
    code: string;
    icon: string;
  };
  city: string;
  fullAddress: string;
  latitude: number;
  longitude: number;
  contactNumber?: string;
  operatingHours?: string;
  status: 'PENDING' | 'APPROVED' | 'REJECTED';
  rejectionReason?: string;
  isDemo: boolean;
  distanceKm?: number;
  avgRating?: number;
  reviewCount?: number;
  primaryPhoto?: string;
  photos?: FacilityPhoto[];
  services: FacilityService[];
  reviews?: FacilityReview[];
  createdAt?: string;
  updatedAt?: string;
}

export interface CityLocation {
  name: string;
  latitude: number;
  longitude: number;
}
