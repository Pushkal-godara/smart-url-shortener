import { Injectable, Logger } from '@nestjs/common';
import { HttpService } from '@nestjs/axios';
import { ConfigService } from '@nestjs/config';
import { firstValueFrom, timeout, catchError, of } from 'rxjs';

@Injectable()
export class SpamService {
  private readonly logger = new Logger(SpamService.name);

  constructor(private http: HttpService, private config: ConfigService) {}

  async score(url: string): Promise<{ score: number; features: Record<string, number> }> {
    const serviceUrl = this.config.get('app.spamServiceUrl');

    try {
      const { data } = await firstValueFrom(
        this.http.post(`${serviceUrl}/score`, { url }).pipe(
          timeout(3000),
          catchError(() => of({ data: { score: 0, features: {} } })),
        ),
      );
      return data;
    } catch (err) {
      this.logger.warn(`Spam service unreachable, defaulting to score 0: ${err.message}`);
      return { score: 0, features: {} };
    }
  }
}
