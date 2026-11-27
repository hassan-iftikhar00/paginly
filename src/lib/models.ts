import "server-only";
import { createGoogleGenerativeAI } from "@ai-sdk/google";
import { createAnthropic } from "@ai-sdk/anthropic";
import { embed, embedMany, type LanguageModel } from "ai";
import { getEnv } from "@/lib/env";

// Must match vector(768) in the database. Changing this means re-embedding every document.
export const EMBEDDING_DIMS = 768;

function google() {
  return createGoogleGenerativeAI({ apiKey: getEnv().GEMINI_API_KEY });
}

// CHAT_MODEL is "<provider>:<model id>". Switching to Claude Haiku is an env change only.
export function getChatModel(): LanguageModel {
  const env = getEnv();
  const sep = env.CHAT_MODEL.indexOf(":");
  const provider = env.CHAT_MODEL.slice(0, sep);
  const id = env.CHAT_MODEL.slice(sep + 1);

  if (provider === "anthropic") {
    if (!env.ANTHROPIC_API_KEY) {
      throw new Error("CHAT_MODEL uses anthropic but ANTHROPIC_API_KEY is not set");
    }
    return createAnthropic({ apiKey: env.ANTHROPIC_API_KEY })(id);
  }
  return google()(id);
}

function assertDims(vectors: number[][]) {
  for (const v of vectors) {
    if (v.length !== EMBEDDING_DIMS) {
      throw new Error(`Embedding has ${v.length} dimensions, expected ${EMBEDDING_DIMS}`);
    }
  }
}

// Embeds document chunks (task type tells Gemini these are the things being searched).
export async function embedDocuments(values: string[]): Promise<number[][]> {
  if (values.length === 0) return [];
  const { embeddings } = await embedMany({
    model: google().embedding(getEnv().EMBEDDING_MODEL),
    values,
    maxParallelCalls: 3,
    providerOptions: {
      google: { outputDimensionality: EMBEDDING_DIMS, taskType: "RETRIEVAL_DOCUMENT" },
    },
  });
  assertDims(embeddings);
  return embeddings;
}

// Embeds a user question (task type tells Gemini this is the search query).
export async function embedQuery(value: string): Promise<number[]> {
  const { embedding } = await embed({
    model: google().embedding(getEnv().EMBEDDING_MODEL),
    value,
    providerOptions: {
      google: { outputDimensionality: EMBEDDING_DIMS, taskType: "RETRIEVAL_QUERY" },
    },
  });
  assertDims([embedding]);
  return embedding;
}
