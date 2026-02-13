import {
  BadRequestException,
  Controller,
  HttpCode,
  Post,
  UploadedFile,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { AuthGuard } from '@nestjs/passport';
import { SpeechService } from 'src/modules/speech/speech.service';

@Controller('speech')
export class SpeechController {
  constructor(private readonly speechService: SpeechService) {}

  @Post('to-text')
  @HttpCode(200)
  @UseGuards(AuthGuard('jwt'))
  @UseInterceptors(
    FileInterceptor('file', {
      limits: { fileSize: 10 * 1024 * 1024 }, // 10MB
      fileFilter: (req, file, cb) => {
        // Basic check: accept only .wav (mime can vary, so also check extension)
        const isWavMime =
          file.mimetype === 'audio/wav' ||
          file.mimetype === 'audio/x-wav' ||
          file.mimetype === 'audio/wave' ||
          file.mimetype === 'audio/vnd.wave';

        const isWavExt = (file.originalname || '').toLowerCase().endsWith('.wav');

        if (!isWavMime && !isWavExt) {
          return cb(new BadRequestException('Only .wav files are allowed'), false);
        }
        cb(null, true);
      },
    }),
  )
  async speechToText(@UploadedFile() file: Express.Multer.File) {
    if (!file?.buffer) {
      throw new BadRequestException('file is required (multipart/form-data, key=file)');
    }

    const result = await this.speechService.speechToTextWav(file);
    return result;
  }
}
