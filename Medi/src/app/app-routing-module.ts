import { NgModule } from '@angular/core';
import { RouterModule, Routes } from '@angular/router';
import { LoginComponent } from './auth/login/login.component';
import { RegisterComponent } from './auth/register/register.component';
import { ChangePasswordPageComponent } from './auth/change-password/change-password.component';
import { authGuard } from './core/guards/auth.guard';

const routes: Routes = [
  { path: '',                redirectTo: 'login', pathMatch: 'full' },
  { path: 'login',           component: LoginComponent },
  { path: 'register',        component: RegisterComponent },
  { path: 'change-password', component: ChangePasswordPageComponent, canActivate: [authGuard] },

  {
    path: '',
    loadChildren: () => import('./dashboard/dashboard-module').then(m => m.DashboardModule),
  },

  { path: '**', redirectTo: 'login' },
];

@NgModule({
  imports: [RouterModule.forRoot(routes)],
  exports: [RouterModule]
})
export class AppRoutingModule { }
