import { NgModule } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RouterModule } from '@angular/router';

import { LayoutComponent } from './layout/layout.component';
import { ChangePasswordCardComponent } from './change-password/change-password-card.component';
import { PaginatorComponent } from './paginator/paginator.component';

/**
 * Shared building blocks reused across lazy-loaded feature modules.
 *  - LayoutComponent: the sidebar/topbar shell
 *  - ChangePasswordCardComponent: drop-in "Change Password" card used on every profile page
 *  - PaginatorComponent: drop-in paged-list footer used on every paged table
 * Re-exports common Angular modules so feature modules don't have to import them all.
 */
@NgModule({
  imports: [
    CommonModule,
    FormsModule,
    RouterModule,
    LayoutComponent,
    ChangePasswordCardComponent,
    PaginatorComponent,
  ],
  exports: [
    LayoutComponent,
    ChangePasswordCardComponent,
    PaginatorComponent,
    CommonModule,
    FormsModule,
    RouterModule,
  ],
})
export class SharedModule {}
