// Leave room for the Server Action's multipart fields below the hosted request limit.
export const MAX_PROOF_BYTES = 4 * 1024 * 1024;
export const PROOF_LIMIT_LABEL = "4 MiB";
export const PROOF_TOO_LARGE = `This file is over ${PROOF_LIMIT_LABEL}. Choose a smaller screenshot or send your proof on WhatsApp.`;
