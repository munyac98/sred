import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, expand, reduce, EMPTY } from 'rxjs';

interface Page {
  data: Record<string, unknown>[];
  total: number;
  page: number;
  pageSize: number;
}

export interface AuthStatus {
  connected: boolean;
  airtableUserId: string | null;
}

@Injectable({ providedIn: 'root' })
export class ApiService {
  private http = inject(HttpClient);

  readonly collections = ['bases', 'tables', 'tickets', 'revisions', 'users'];

  fetchAll(collection: string): Observable<Record<string, unknown>[]> {
    const get = (page: number) =>
      this.http.get<Page>(`/api/${collection}?page=${page}&pageSize=50`);

    return get(1).pipe(
      expand((res) =>
        res.page * res.pageSize < res.total ? get(res.page + 1) : EMPTY
      ),
      reduce((acc, res) => acc.concat(res.data), [] as Record<string, unknown>[])
    );
  }

  sync(type: string): Observable<{ jobId: string; type: string }> {
    return this.http.post<{ jobId: string; type: string }>(`/sync/${type}`, {});
  }

  status(): Observable<AuthStatus> {
    return this.http.get<AuthStatus>('/auth/status');
  }
}
