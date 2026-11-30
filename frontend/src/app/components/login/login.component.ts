import { Component, OnInit, OnDestroy } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { Subscription } from 'rxjs';
import { AuthService } from '../../services/auth.service';
import { ApiService, ConnectionMode, ConnectionState } from '../../services/api.service';
import { UserRole } from '../../models/user.model';

@Component({
  selector: 'app-login',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './login.component.html',
  styleUrls: ['./login.component.css']
})
export class LoginComponent implements OnInit, OnDestroy {
  selectedRole: UserRole = 'user';
  username = '';
  password = '';
  showPassword = false;
  isLoading = false;
  errorMessage = '';

  // Connection Settings Modal State
  showConnectionModal = false;
  connectionState: ConnectionState = {
    connected: false,
    checking: false,
    mode: 'lan',
    ip: '10.77.17.203',
    port: '3000',
    url: 'http://10.77.17.203:3000/api'
  };

  // Modal form fields
  selectedMode: ConnectionMode = 'lan';
  targetIp = '10.77.17.203';
  targetPort = '3000';
  isTesting = false;
  testResult: { success: boolean; message: string } | null = null;

  private sub?: Subscription;

  constructor(
    private authService: AuthService,
    public apiService: ApiService,
    private router: Router
  ) {
    const user = this.authService.currentUser;
    if (user) {
      this.redirectByRole(user.role);
    }
  }

  ngOnInit(): void {
    this.sub = this.apiService.connectionState$.subscribe((state) => {
      this.connectionState = state;
      this.selectedMode = state.mode;
      this.targetIp = state.ip;
      this.targetPort = state.port;
    });
  }

  ngOnDestroy(): void {
    this.sub?.unsubscribe();
  }

  selectRole(role: UserRole): void {
    this.selectedRole = role;
    this.errorMessage = '';
  }

  fillDemoCredentials(role: UserRole): void {
    this.selectedRole = role;
    this.errorMessage = '';
    if (role === 'user') {
      this.username = 'shecare_user';
      this.password = 'User@123';
    } else if (role === 'facility_owner') {
      this.username = 'shecare_owner';
      this.password = 'Owner@123';
    } else if (role === 'admin') {
      this.username = 'shecare_admin';
      this.password = 'Admin@123';
    }
  }

  togglePasswordVisibility(): void {
    this.showPassword = !this.showPassword;
  }

  onSubmit(): void {
    if (!this.username.trim() || !this.password) {
      this.errorMessage = 'Please enter both username and password.';
      return;
    }

    this.isLoading = true;
    this.errorMessage = '';

    this.authService
      .login({
        username: this.username.trim(),
        password: this.password,
        role: this.selectedRole
      })
      .subscribe({
        next: (res) => {
          this.isLoading = false;
          this.redirectByRole(res.user.role);
        },
        error: (err) => {
          this.isLoading = false;
          if (err.status === 403) {
            this.errorMessage = err.error?.error || 'Role mismatch: Selected role does not match authenticated account.';
          } else if (err.status === 401) {
            this.errorMessage = 'Invalid username or password. Please check your credentials.';
          } else if (err.status === 0 || err.name === 'TimeoutError') {
            this.errorMessage = `Cannot reach SheCare server at ${this.connectionState.url}. Tap 'Backend Settings' below to adjust IP/Mode.`;
          } else {
            this.errorMessage = err.error?.error || 'Unable to connect to SheCare server. Please check your backend connection.';
          }
        }
      });
  }

  // --- Connection Settings Modal ---

  openSettings(): void {
    this.showConnectionModal = true;
    this.testResult = null;
    this.selectedMode = this.connectionState.mode;
    this.targetIp = this.connectionState.ip;
    this.targetPort = this.connectionState.port;
  }

  closeSettings(): void {
    this.showConnectionModal = false;
    this.testResult = null;
  }

  setModalMode(mode: ConnectionMode): void {
    this.selectedMode = mode;
    this.testResult = null;
    if (mode === 'usb') {
      this.targetIp = '127.0.0.1';
    }
  }

  getComputedPreviewUrl(): string {
    const port = this.targetPort.trim() || '3000';
    if (this.selectedMode === 'pc') {
      return `http://localhost:${port} or http://10.0.2.2:${port}`;
    } else if (this.selectedMode === 'lan') {
      const ip = this.targetIp.trim() || '10.77.17.203';
      return `http://${ip}:${port}`;
    } else if (this.selectedMode === 'usb') {
      return `http://127.0.0.1:${port}`;
    }
    return `http://localhost:${port}`;
  }

  async onTestConnection(): Promise<void> {
    this.isTesting = true;
    this.testResult = null;

    let testUrl = '';
    const port = this.targetPort.trim() || '3000';

    if (this.selectedMode === 'pc') {
      testUrl = `http://localhost:${port}/api`;
    } else if (this.selectedMode === 'lan') {
      const ip = this.targetIp.trim();
      if (!ip) {
        this.isTesting = false;
        this.testResult = { success: false, message: 'Please enter your laptop IPv4 address.' };
        return;
      }
      testUrl = `http://${ip}:${port}/api`;
    } else if (this.selectedMode === 'usb') {
      testUrl = `http://127.0.0.1:${port}/api`;
    }

    const res = await this.apiService.testConnection(testUrl);
    this.isTesting = false;

    if (res.success) {
      this.testResult = {
        success: true,
        message: `Connected successfully! (Server: ${res.data?.status || 'ok'}, Database: ${res.data?.database || 'connected'})`
      };
    } else {
      this.testResult = {
        success: false,
        message: res.error || 'Connection failed. Verify server is running and device is on same network.'
      };
    }
  }

  async onSaveConnection(): Promise<void> {
    this.isTesting = true;
    this.testResult = null;

    const res = await this.apiService.saveConnectionSettings(
      this.selectedMode,
      this.targetIp,
      this.targetPort
    );

    this.isTesting = false;
    if (res.success) {
      this.testResult = {
        success: true,
        message: 'Settings saved and backend connected successfully!'
      };
      setTimeout(() => {
        this.closeSettings();
      }, 1200);
    } else {
      this.testResult = {
        success: false,
        message: res.error || 'Failed to save or connect to backend.'
      };
    }
  }

  private redirectByRole(role: UserRole): void {
    if (role === 'user') {
      this.router.navigate(['/map']);
    } else if (role === 'facility_owner') {
      this.router.navigate(['/owner']);
    } else if (role === 'admin') {
      this.router.navigate(['/admin']);
    }
  }
}
