import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { ApiService } from '../../services/api.service';
import { AuthService } from '../../services/auth.service';
import { Facility, FacilityCategory, ServiceAvailability } from '../../models/facility.model';

@Component({
  selector: 'app-owner-dashboard',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './owner-dashboard.component.html',
  styleUrls: ['./owner-dashboard.component.css']
})
export class OwnerDashboardComponent implements OnInit {
  activeTab: 'my-facilities' | 'add-facility' | 'availability' | 'submissions' = 'my-facilities';
  facilities: Facility[] = [];
  categories: FacilityCategory[] = [];
  isLoading = false;
  successMessage = '';
  errorMessage = '';

  // Add Facility Form Model
  facilityName = '';
  facilityDesc = '';
  selectedCategoryId = 1;
  city = 'Coimbatore';
  fullAddress = '';
  latitude = 11.0168;
  longitude = 76.9558;
  contactNumber = '';
  operatingHours = '06:00 AM - 10:00 PM';
  photoUrl = 'https://images.unsplash.com/photo-1584622650111-993a426fbf0a?auto=format&fit=crop&w=800&q=80';

  // Available Services Form Checkboxes
  availableServices = [
    { id: 1, name: 'Restroom Facilities', selected: true, status: 'Available' as ServiceAvailability },
    { id: 2, name: 'Menstrual Products (Pads/Tampons)', selected: true, status: 'Available' as ServiceAvailability },
    { id: 3, name: 'Continuous Clean Water', selected: true, status: 'Available' as ServiceAvailability },
    { id: 4, name: 'Hygiene & Sanitization Station', selected: true, status: 'Available' as ServiceAvailability },
    { id: 5, name: 'Disposal Unit / Incinerator', selected: true, status: 'Available' as ServiceAvailability },
    { id: 6, name: 'Healthcare & First Aid', selected: false, status: 'Unavailable' as ServiceAvailability },
    { id: 7, name: 'Menstrual Support / Emergency Aid', selected: true, status: 'Available' as ServiceAvailability }
  ];

  // Availability Management Selection
  selectedFacilityForUpdates: Facility | null = null;
  facilityServiceUpdates: { serviceId: number; name: string; status: ServiceAvailability }[] = [];
  isSavingAvailability = false;

  constructor(
    public authService: AuthService,
    private apiService: ApiService,
    private router: Router
  ) {}

  ngOnInit(): void {
    if (!this.authService.isAuthenticated()) {
      this.router.navigate(['/login']);
      return;
    }
    this.loadOwnerData();
  }

  loadOwnerData(): void {
    this.isLoading = true;
    this.apiService.getOwnerFacilities().subscribe({
      next: (data) => {
        this.isLoading = false;
        this.facilities = data;
        if (this.facilities.length > 0 && !this.selectedFacilityForUpdates) {
          this.selectFacilityForUpdates(this.facilities[0]);
        }
      },
      error: (err) => {
        this.isLoading = false;
        this.errorMessage = err.error?.error || 'Failed to fetch owner facilities.';
      }
    });

    this.apiService.getCategories().subscribe({
      next: (cats) => (this.categories = cats),
      error: () => {}
    });
  }

  selectTab(tab: 'my-facilities' | 'add-facility' | 'availability' | 'submissions'): void {
    this.activeTab = tab;
    this.successMessage = '';
    this.errorMessage = '';
  }

  // Pre-fill location coordinates based on Tamil Nadu city selection
  onCityChanged(): void {
    const cityCoords: { [key: string]: [number, number] } = {
      Coimbatore: [11.0168, 76.9558],
      Chennai: [13.0827, 80.2707],
      Madurai: [9.9252, 78.1198],
      Salem: [11.6643, 78.1460],
      Tiruppur: [11.1085, 77.3411],
      Erode: [11.3410, 77.7172],
      Tiruchirappalli: [10.7905, 78.7047],
      Vellore: [12.9165, 79.1325],
      Thanjavur: [10.7870, 79.1378],
      Tirunelveli: [8.7139, 77.7567]
    };
    if (cityCoords[this.city]) {
      this.latitude = cityCoords[this.city][0];
      this.longitude = cityCoords[this.city][1];
    }
  }

  submitNewFacility(): void {
    if (!this.facilityName.trim() || !this.fullAddress.trim() || !this.city) {
      this.errorMessage = 'Please provide facility name, address, and city.';
      return;
    }

    this.isLoading = true;
    this.errorMessage = '';
    this.successMessage = '';

    const selectedServicesPayload = this.availableServices
      .filter((s) => s.selected)
      .map((s) => ({ service_id: s.id, status: s.status }));

    const formData = new FormData();
    formData.append('name', this.facilityName.trim());
    formData.append('description', this.facilityDesc.trim());
    formData.append('categoryId', this.selectedCategoryId.toString());
    formData.append('city', this.city);
    formData.append('fullAddress', this.fullAddress.trim());
    formData.append('latitude', this.latitude.toString());
    formData.append('longitude', this.longitude.toString());
    formData.append('contactNumber', this.contactNumber.trim());
    formData.append('operatingHours', this.operatingHours.trim());
    formData.append('photoUrl', this.photoUrl.trim());
    formData.append('services', JSON.stringify(selectedServicesPayload));

    this.apiService.addFacility(formData).subscribe({
      next: (res) => {
        this.isLoading = false;
        this.successMessage = res.message || 'Facility successfully submitted. Status: PENDING Admin verification.';
        // Reset form
        this.facilityName = '';
        this.facilityDesc = '';
        this.fullAddress = '';
        this.loadOwnerData();
        this.activeTab = 'submissions';
      },
      error: (err) => {
        this.isLoading = false;
        this.errorMessage = err.error?.error || 'Failed to submit facility.';
      }
    });
  }

  selectFacilityForUpdates(facility: Facility): void {
    this.selectedFacilityForUpdates = facility;
    this.facilityServiceUpdates = (facility.services || []).map((s) => ({
      serviceId: s.id,
      name: s.name,
      status: s.status
    }));
  }

  onFacilitySelectChange(facilityId: any): void {
    const idNum = Number(facilityId);
    const match = this.facilities.find((f) => f.id === idNum);
    if (match) {
      this.selectFacilityForUpdates(match);
    }
  }

  saveAvailability(): void {
    if (!this.selectedFacilityForUpdates) return;

    this.isSavingAvailability = true;
    this.successMessage = '';
    this.errorMessage = '';

    const payload = this.facilityServiceUpdates.map((u) => ({
      serviceId: u.serviceId,
      status: u.status
    }));

    this.apiService
      .updateServiceAvailability(this.selectedFacilityForUpdates.id, payload)
      .subscribe({
        next: (res) => {
          this.isSavingAvailability = false;
          this.successMessage = res.message || 'Availability updated successfully in real-time.';
          this.loadOwnerData();
        },
        error: (err) => {
          this.isSavingAvailability = false;
          this.errorMessage = err.error?.error || 'Failed to update availability.';
        }
      });
  }

  formatDate(dateStr?: string): string {
    if (!dateStr) return 'Recently';
    try {
      const d = new Date(dateStr);
      return d.toLocaleString('en-IN', {
        timeZone: 'Asia/Kolkata',
        day: 'numeric',
        month: 'short',
        hour: '2-digit',
        minute: '2-digit'
      });
    } catch (e) {
      return dateStr;
    }
  }

  logout(): void {
    this.authService.logout();
    this.router.navigate(['/login']);
  }
}
