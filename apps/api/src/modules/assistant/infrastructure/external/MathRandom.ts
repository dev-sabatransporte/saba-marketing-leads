import { Injectable } from '@nestjs/common';
import type { RandomPort } from '../../application/ports/out/RandomPort';

@Injectable()
export class MathRandom implements RandomPort {
  next(): number {
    return Math.random();
  }
}
