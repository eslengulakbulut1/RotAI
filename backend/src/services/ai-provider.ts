import { z } from 'zod';
import { env } from '../config/env';
import { AiService, ProviderResult } from './ai.service';

export interface StructuredAiRequest<T> {
  schema: z.ZodType<T>;
  instruction: string;
  input: string;
  task: string;
  maxOutputTokens?: number;
}

export interface AiProvider {
  readonly name: string;
  readonly model?: string;
  generateStructured<T>(request: StructuredAiRequest<T>): Promise<ProviderResult<T>>;
}

/** Adapter for new workflows; it delegates to the existing Gemini JSON/validation pipeline. */
export class GeminiAiProvider implements AiProvider {
  readonly name = 'gemini';
  readonly model = env.GEMINI_MODEL;

  generateStructured<T>(request: StructuredAiRequest<T>): Promise<ProviderResult<T>> {
    return AiService.generateStructured(
      request.schema,
      request.instruction,
      request.input,
      request.task,
      request.maxOutputTokens
    );
  }
}

/** Register future providers here without changing CV analysis callers. */
export function createAiProvider(name = env.AI_PROVIDER): AiProvider {
  switch (name.trim().toLowerCase()) {
    case 'gemini':
      return new GeminiAiProvider();
    default:
      throw new Error(`Unsupported AI provider: ${name}`);
  }
}
