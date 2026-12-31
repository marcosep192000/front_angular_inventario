import { Component, Input, OnChanges, SimpleChanges } from '@angular/core';
import { MatIconModule } from '@angular/material/icon';
import { MatPaginatorModule } from '@angular/material/paginator';

@Component({
  selector: 'ip-table-panel',
  standalone: true,
  imports: [MatIconModule, MatPaginatorModule],
  host: { class: 'ip-table-panel ip-product-list' },
  template: `
    <div class="ip-table-summary">
      <span class="ip-table-count">
        <mat-icon>inventory</mat-icon>
        {{ label }} · {{ rows.length }} {{ rows.length === 1 ? 'registro' : 'registros' }}
      </span>
      @if (rows.length) { <span>Mostrando página {{ pageIndex + 1 }}</span> }
    </div>
    <div class="ip-table-scroll"><ng-content /></div>
    <mat-paginator class="ip-table-paginator" [attr.aria-label]="'Paginación de ' + label"
      [length]="rows.length" [pageIndex]="pageIndex" [pageSize]="pageSize"
      [pageSizeOptions]="[5, 8, 10, 25]" showFirstLastButtons
      (page)="pageIndex = $event.pageIndex; pageSize = $event.pageSize; updatePage()">
    </mat-paginator>
  `
})
export class InstitutionalTablePanelComponent<T> implements OnChanges {
  @Input({ required: true }) rows: T[] = [];
  @Input({ required: true }) label = '';
  @Input() contextKey?: string | number;
  pageIndex = 0;
  pageSize = 10;
  pageRows: T[] = [];

  ngOnChanges(changes: SimpleChanges) {
    if (changes['contextKey']) this.pageIndex = 0;
    this.updatePage();
  }

  updatePage() {
    const lastPage = Math.max(0, Math.ceil(this.rows.length / this.pageSize) - 1);
    this.pageIndex = Math.min(this.pageIndex, lastPage);
    const start = this.pageIndex * this.pageSize;
    this.pageRows = this.rows.slice(start, start + this.pageSize);
  }
}
