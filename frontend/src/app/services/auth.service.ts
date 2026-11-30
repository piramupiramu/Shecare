import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { BehaviorSubject, Observable, tap } from 'rxjs';
import { User, AuthResponse, UserRole } from '../models/user.model';
import { ApiService } from './api.service';

@Injectable({
  providedIn: 'root'
})
export class AuthService {
  private currentUserSubject = new BehaviorSubject<User | null>(null);
  public currentUser$ = this.currentUserSubject.asObservable();

  constructor(private http: HttpClient, private api: ApiService) {
    this.loadPersistedUser();
  }

  private loadPersistedUser(): void {
    const token = localStorage.getItem('shecare_token');
    const userStr = localStorage.getItem('shecare_user');
    if (token && userStr) {
      try {
        const user = JSON.parse(userStr) as User;
        this.currentUserSubject.next(user);
      } catch (e) {
        this.logout();
      }
    }
  }

  get currentUser(): User | null {
    return this.currentUserSubject.value;
  }

  isAuthenticated(): boolean {
    return !!this.currentUserSubject.value && !!localStorage.getItem('shecare_token');
  }

  login(credentials: { username: string; password: string; role?: string }): Observable<AuthResponse> {
    const url = `${this.api.getBaseUrl()}/auth/login`;
    return this.http.post<AuthResponse>(url, credentials).pipe(
      tap((res) => {
        localStorage.setItem('shecare_token', res.token);
        localStorage.setItem('shecare_user', JSON.stringify(res.user));
        this.currentUserSubject.next(res.user);
      })
    );
  }

  logout(): void {
    localStorage.removeItem('shecare_token');
    localStorage.removeItem('shecare_user');
    this.currentUserSubject.next(null);
  }
}
