import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { MatToolbarModule } from '@angular/material/toolbar';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatSelectModule } from '@angular/material/select';
import { MatInputModule } from '@angular/material/input';
import { MatButtonModule } from '@angular/material/button';
import { MatSnackBar, MatSnackBarModule } from '@angular/material/snack-bar';
import { AgGridAngular } from 'ag-grid-angular';
import { ColDef, RowClickedEvent } from 'ag-grid-community';
import { ApiService, AuthStatus } from './api.service';

interface UserOption {
  label: string;
  value: string;
}

interface Crumb {
  label: string;
  collection: string;
  predicate?: (row: Record<string, unknown>) => boolean;
}

@Component({
  selector: 'app-root',
  imports: [
    FormsModule,
    MatToolbarModule,
    MatFormFieldModule,
    MatSelectModule,
    MatInputModule,
    MatButtonModule,
    MatSnackBarModule,
    AgGridAngular,
  ],
  templateUrl: './app.component.html',
  styleUrl: './app.component.scss',
})
export class AppComponent implements OnInit {
  private api = inject(ApiService);
  private snackbar = inject(MatSnackBar);

  integrations = ['Airtable'];
  integration = 'Airtable';
  collections = this.api.collections;
  syncTypes = ['schema', 'revisions', 'users'];

  status = signal<AuthStatus | null>(null);
  users = signal<UserOption[]>([]);
  user = signal('');
  collection = signal('bases');
  search = signal('');

  rowData = signal<Record<string, unknown>[]>([]);
  columnDefs = signal<ColDef[]>([]);
  crumbs = signal<Crumb[]>([]);

  // selected user name + search both narrow the grid via AG Grid's quick filter
  filterText = computed(() => [this.search(), this.user()].filter(Boolean).join(' '));

  rowStyle = computed(() =>
    this.collection() === 'bases' || this.collection() === 'tables'
      ? { cursor: 'pointer' }
      : undefined
  );

  defaultColDef: ColDef = {
    sortable: true,
    filter: true,
    resizable: true,
    minWidth: 140,
    valueGetter: (p) => {
      const value = p.data?.[p.colDef.field as string];
      return value !== null && typeof value === 'object'
        ? JSON.stringify(value)
        : value;
    },
  };

  ngOnInit() {
    this.refreshStatus();
    window.addEventListener('focus', () => this.refreshStatus());

    this.api.fetchAll('users').subscribe((rows) => {
      this.users.set(
        rows.map((u) => ({
          label: String(u['displayName'] || u['userName'] || u['email'] || u['airtableId']),
          value: String(u['displayName'] || u['userName'] || ''),
        }))
      );
    });

    this.load('bases');
  }

  load(collection: string) {
    this.setCrumbs([{ label: collection, collection }]);
  }

  onRowClick(event: RowClickedEvent) {
    const row = event.data;
    const id = row?.['airtableId'];
    if (!id) return;

    if (this.collection() === 'bases') {
      this.pushCrumb(String(row['name'] || id), 'tables', (r) => r['baseId'] === id);
    } else if (this.collection() === 'tables') {
      this.pushCrumb(String(row['name'] || id), 'tickets', (r) => r['tableId'] === id);
    }
  }

  goTo(index: number) {
    this.setCrumbs(this.crumbs().slice(0, index + 1));
  }

  private pushCrumb(
    label: string,
    collection: string,
    predicate: (row: Record<string, unknown>) => boolean
  ) {
    this.setCrumbs([...this.crumbs(), { label, collection, predicate }]);
  }

  private setCrumbs(crumbs: Crumb[]) {
    this.crumbs.set(crumbs);
    const last = crumbs[crumbs.length - 1];
    this.collection.set(last.collection);
    this.api.fetchAll(last.collection).subscribe((rows) => {
      const filtered = last.predicate ? rows.filter(last.predicate) : rows;
      this.columnDefs.set(buildColumns(filtered));
      this.rowData.set(filtered);
    });
  }

  sync(type: string) {
    this.api.sync(type).subscribe({
      next: () => this.snackbar.open(`Queued ${type} sync`, 'OK', { duration: 3000 }),
      error: () => this.snackbar.open(`Failed to queue ${type} sync`, 'OK', { duration: 3000 }),
    });
  }

  refreshStatus() {
    this.api.status().subscribe((s) => this.status.set(s));
  }
}

const HIDDEN_FIELDS = new Set(['_id', '__v']);

function buildColumns(rows: Record<string, unknown>[]): ColDef[] {
  const fields = new Set<string>();
  for (const row of rows) {
    Object.keys(row).forEach((k) => {
      if (!HIDDEN_FIELDS.has(k)) fields.add(k);
    });
  }
  return [...fields].map((field) => ({ field }));
}
