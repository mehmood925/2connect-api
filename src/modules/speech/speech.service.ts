import { Injectable, Logger, BadRequestException } from '@nestjs/common';
import { SpeechClient } from '@google-cloud/speech';

@Injectable()
export class SpeechService {
  private readonly logger = new Logger(SpeechService.name);
  private readonly client: SpeechClient;

  constructor() {
    const projectId = process.env.GCP_PROJECT_ID;
    const clientEmail = process.env.GCP_CLIENT_EMAIL;

    let privateKey = process.env.GCP_PRIVATE_KEY;

    if (!projectId || !clientEmail || !privateKey) {
      throw new Error('Missing Google Speech-to-Text environment variables');
    }

    // Remove wrapping quotes if they exist (sometimes .env keeps them)
    privateKey = privateKey.replace(/^"|"$/g, '').replace(/^'|'$/g, '');

    // Fix newlines
    privateKey = privateKey.replace(/\\n/g, '\n');

    // Remove windows CR if present
    privateKey = privateKey.replace(/\r/g, '');

    // Quick sanity checks (safe logging)
    if (!privateKey.includes('BEGIN PRIVATE KEY') || !privateKey.includes('END PRIVATE KEY')) {
      throw new Error('GCP_PRIVATE_KEY is not a valid PEM key (missing BEGIN/END)');
    }

    this.client = new SpeechClient({
      projectId,
      credentials: {
        client_email: clientEmail,
        private_key: privateKey,
      },
    });
  }

  /**
   * MVP: expects a WAV file buffer (PCM LINEAR16 is most common).
   * If your WAV is not LINEAR16 or sampleRate differs, adjust config.
   */
  async speechToTextWav(file: Express.Multer.File) {
    this.logger.log(`----- SPEECH TO TEXT (WAV) -----`);
    this.logger.log({
      originalname: file.originalname,
      mimetype: file.mimetype,
      size: file.size,
    });

    // Convert audio bytes to base64 (Google STT expects base64 content)
    const audioBytes = file.buffer.toString('base64');

    const request = {
      audio: { content: audioBytes },
      config: {
        encoding: 'LINEAR16' as const,
        languageCode: 'en-US',
        enableAutomaticPunctuation: true,
        model: 'latest_short',
      },
    };

    try {
      const [response] = await this.client.recognize(request);

      const alternatives = response.results?.flatMap(r => r.alternatives || []) || [];

      if (!alternatives.length) {
        return {
          text: '',
          confidence: null,
        };
      }

      const best = response.results?.[0]?.alternatives?.[0];

      return {
        text: best?.transcript?.trim() || '',
        confidence: typeof best?.confidence === 'number' ? best.confidence : null,
      };
    } catch (err: any) {
      this.logger.error(err?.message || err);

      throw new BadRequestException(err?.message || 'Failed to convert speech to text');
    }
  }
}
