import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { ApiService } from '../../services/api.service';
import { AuthService } from '../../services/auth.service';
import { Facility } from '../../models/facility.model';

@Component({
  selector: 'app-admin-dashboard',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './admin-dashboard.component.html',
  styleUrls: ['./admin-dashboard.component.css']
})
export class AdminDashboardComponent implements OnInit {
  activeTab: 'pending' | 'approved' | 'owners' | 'reports' = 'pending';
  pendingFacilities: Facility[] = [];
  approvedFacilities: Facility[] = [];
  ownersList: any[] = [];
  reportsList: any[] = [];
  auditLogs: any[] = [];

  isLoading = false;
  successMessage = '';
  errorMessage = '';

  // Reject Modal State
  selectedFacilityForReject: Facility | null = null;
  rejectionReason = '';
  isProcessingAction = false;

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
    this.loadAdminData();
  }

  loadAdminData(): void {
    this.isLoading = true;
    this.apiService.getPendingFacilities().subscribe({
      next: (data) => {
        this.isLoading = false;
        this.pendingFacilities = data;
      },
      error: (err) => {
        this.isLoading = false;
        this.errorMessage = err.error?.error || 'Failed to load pending facilities.';
      }
    });

    this.apiService.getApprovedFacilities().subscribe({
      next: (data) => (this.approvedFacilities = data),
      error: () => {}
    });

    this.apiService.getFacilityOwners().subscribe({
      next: (data) => (this.ownersList = data),
      error: () => {}
    });

    this.apiService.getReports().subscribe({
      next: (data) => (this.reportsList = data),
      error: () => {}
    });

    this.apiService.getAuditLogs().subscribe({
      next: (data) => (this.auditLogs = data),
      error: () => {}
    });
  }

  selectTab(tab: 'pending' | 'approved' | 'owners' | 'reports'): void {
    this.activeTab = tab;
    this.successMessage = '';
    this.errorMessage = '';
  }

  approve(facility: Facility): void {
    if (confirm(`Are you sure you want to approve "${facility.name}" and make it live on the public map?`)) {
      this.isProcessingAction = true;
      this.apiService.approveFacility(facility.id).subscribe({
        next: (res) => {
          this.isProcessingAction = false;
          this.successMessage = res.message || `Facility "${facility.name}" approved successfully!`;
          this.loadAdminData();
        },
        error: (err) => {
          this.isProcessingAction = false;
          this.errorMessage = err.error?.error || 'Failed to approve facility.';
        }
      });
    }
  }

  openRejectModal(facility: Facility): void {
    this.selectedFacilityForReject = facility;
    this.rejectionReason = '';
  }

  closeRejectModal(): void {
    this.selectedFacilityForReject = null;
  }

  confirmReject(): void {
    if (!this.selectedFacilityForReject) return;
    if (!this.rejectionReason.trim()) {
      alert('Please provide a reason for rejecting this facility.');
      return;
    }

    this.isProcessingAction = true;
    this.apiService
      .rejectFacility(this.selectedFacilityForReject.id, this.rejectionReason.trim())
      .subscribe({
        next: (res) => {
          this.isProcessingAction = false;
          this.successMessage = res.message || 'Facility submission rejected.';
          this.closeRejectModal();
          this.loadAdminData();
        },
        error: (err) => {
          this.isProcessingAction = false;
          this.errorMessage = err.error?.error || 'Failed to reject facility.';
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
