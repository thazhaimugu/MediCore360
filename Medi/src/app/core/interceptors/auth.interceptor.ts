import { Injectable } from '@angular/core';
import {
  HttpErrorResponse,
  HttpEvent,
  HttpHandler,
  HttpInterceptor,
  HttpRequest,
} from '@angular/common/http';
import { Router } from '@angular/router';
import { Observable, throwError } from 'rxjs';
import { catchError } from 'rxjs/operators';
import { AuthService } from '../services/auth.service';

@Injectable()
export class AuthInterceptor implements HttpInterceptor {
  private static readonly AUTH_PATHS = ['/api/auth/login', '/api/auth/register', '/api/auth/change-password'];
  // Guards against repeated redirects when multiple parallel requests 401 simultaneously.
  private redirecting = false;

  constructor(private auth: AuthService, private router: Router) {}

  intercept(req: HttpRequest<any>, next: HttpHandler): Observable<HttpEvent<any>> {
    const token = this.auth.getToken();
    if (token) {
      req = req.clone({ setHeaders: { Authorization: `Bearer ${token}` } });
    }

    return next.handle(req).pipe(
      catchError((err: HttpErrorResponse) => {
        if (err.status === 401 && !this.isAuthEndpoint(req.url)) {
          this.handleSessionExpired();
        }
        return throwError(() => err);
      }),
    );
  }

  private isAuthEndpoint(url: string): boolean {
    return AuthInterceptor.AUTH_PATHS.some(p => url.includes(p));
  }

  private handleSessionExpired(): void {
    if (this.redirecting) return;
    this.redirecting = true;
    sessionStorage.removeItem('token');
    sessionStorage.removeItem('user');
    this.router.navigate(['/login'], { queryParams: { sessionExpired: '1' } })
      .finally(() => { this.redirecting = false; });
  }
}
