import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { AuthService } from '../services/auth.service';

function loginUrl(router: Router, expired: boolean) {
  return router.createUrlTree(['/login'], expired ? { queryParams: { sessionExpired: '1' } } : undefined);
}

export const authGuard: CanActivateFn = () => {
  const auth = inject(AuthService);
  const router = inject(Router);

  const token = auth.getToken();
  const wasExpired = !!token && auth.isTokenExpired(token);
  if (auth.isLoggedIn()) return true;
  return loginUrl(router, wasExpired);
};

export const roleGuard = (role: string): CanActivateFn => () => {
  const auth = inject(AuthService);
  const router = inject(Router);
  const token = auth.getToken();
  const wasExpired = !!token && auth.isTokenExpired(token);
  if (!auth.isLoggedIn()) return loginUrl(router, wasExpired);
  if (auth.getRole().toLowerCase() === role.toLowerCase()) return true;
  return loginUrl(router, false);
};
