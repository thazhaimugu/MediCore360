import { ChangeDetectionStrategy, Component, EventEmitter, Input, Output } from '@angular/core';
import { FormsModule } from '@angular/forms';

@Component({
  selector: 'app-paginator',
  standalone: true,
  imports: [FormsModule],
  templateUrl: './paginator.component.html',
  styleUrls: ['./paginator.component.css'],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PaginatorComponent {
  @Input() page = 1;
  @Input() pageSize = 20;
  @Input() totalCount = 0;
  @Input() pageSizeOptions: number[] = [10, 20, 50, 100];
  @Input() disabled = false;
  @Input() accent: 'teal' | 'purple' | 'slate' | 'indigo' = 'teal';

  @Output() pageChange = new EventEmitter<number>();
  @Output() pageSizeChange = new EventEmitter<number>();

  get totalPages(): number {
    if (!this.totalCount || !this.pageSize) return 1;
    return Math.max(1, Math.ceil(this.totalCount / this.pageSize));
  }

  get rangeStart(): number {
    if (this.totalCount === 0) return 0;
    return (this.page - 1) * this.pageSize + 1;
  }

  get rangeEnd(): number {
    return Math.min(this.page * this.pageSize, this.totalCount);
  }

  prev(): void {
    if (this.disabled || this.page <= 1) return;
    this.pageChange.emit(this.page - 1);
  }

  next(): void {
    if (this.disabled || this.page >= this.totalPages) return;
    this.pageChange.emit(this.page + 1);
  }

  goFirst(): void {
    if (this.disabled || this.page === 1) return;
    this.pageChange.emit(1);
  }

  goLast(): void {
    if (this.disabled || this.page === this.totalPages) return;
    this.pageChange.emit(this.totalPages);
  }

  onSizeChange(v: string | number): void {
    if (this.disabled) return;
    const n = typeof v === 'string' ? parseInt(v, 10) : v;
    if (!Number.isFinite(n) || n <= 0) return;
    this.pageSizeChange.emit(n);
  }
}
