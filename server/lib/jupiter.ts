import fetch from 'cross-fetch';

const JUPITER_API_BASE = 'https://quote-api.jup.ag/v6';

// Token mint addresses for Solana mainnet
export const TOKEN_MINTS: Record<string, string> = {
  SOL: 'So11111111111111111111111111111111111111112',
  USDC: 'EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v',
  USDT: 'Es9vMFrzaCERmJfrF4H2FYD4KCoNkY11McCe8BenwNYB',
  RAY: '4k3Dyjzvzp8eMZWUXbBCjEvwSkkk59S5iCNLY3QrkX6R',
  SRM: 'SRMuApVNdxXokk5GT7XD5cUUgXMBCoAz2LHeuAoKWRt',
};

// Token decimals for amount conversion
export const TOKEN_DECIMALS: Record<string, number> = {
  SOL: 9,
  USDC: 6,
  USDT: 6,
  RAY: 6,
  SRM: 6,
};

export interface JupiterQuote {
  inputMint: string;
  inAmount: string;
  outputMint: string;
  outAmount: string;
  otherAmountThreshold: string;
  swapMode: string;
  slippageBps: number;
  priceImpactPct: string;
  routePlan: Array<{
    swapInfo: {
      ammKey: string;
      label: string;
      inputMint: string;
      outputMint: string;
      inAmount: string;
      outAmount: string;
      feeAmount: string;
    };
    percent: number;
  }>;
}

export interface JupiterSwapResponse {
  swapTransaction: string;
  lastValidBlockHeight: number;
  prioritizationFeeLamports: number;
}

/**
 * Get a swap quote from Jupiter Aggregator
 * @param fromToken - Source token symbol (e.g., 'SOL')
 * @param toToken - Destination token symbol (e.g., 'USDC')
 * @param amount - Amount in human-readable format (e.g., 1.5 for 1.5 SOL)
 * @param slippage - Slippage tolerance in percentage (e.g., 0.5 for 0.5%)
 * @returns Jupiter quote with pricing and route information
 */
export async function getJupiterQuote(
  fromToken: string,
  toToken: string,
  amount: number,
  slippage: number = 0.5
): Promise<JupiterQuote> {
  const inputMint = TOKEN_MINTS[fromToken];
  const outputMint = TOKEN_MINTS[toToken];
  
  if (!inputMint || !outputMint) {
    throw new Error(`Unsupported token: ${fromToken} or ${toToken}`);
  }

  // Convert human-readable amount to smallest unit (lamports, microUSDC, etc.)
  const decimals = TOKEN_DECIMALS[fromToken];
  const amountInSmallestUnit = Math.floor(amount * Math.pow(10, decimals));

  // Convert slippage percentage to basis points (0.5% = 50 bps)
  const slippageBps = Math.floor(slippage * 100);

  const params = new URLSearchParams({
    inputMint,
    outputMint,
    amount: amountInSmallestUnit.toString(),
    slippageBps: slippageBps.toString(),
    onlyDirectRoutes: 'false',
    maxAccounts: '64',
  });

  const response = await fetch(`${JUPITER_API_BASE}/quote?${params.toString()}`);

  if (!response.ok) {
    const error = await response.text();
    throw new Error(`Jupiter API error: ${response.status} - ${error}`);
  }

  const quote: JupiterQuote = await response.json();
  return quote;
}

/**
 * Build a swap transaction using Jupiter Aggregator
 * @param quote - Quote from getJupiterQuote
 * @param userPublicKey - User's wallet public key
 * @returns Serialized transaction ready to sign
 */
export async function buildJupiterSwap(
  quote: JupiterQuote,
  userPublicKey: string
): Promise<JupiterSwapResponse> {
  const response = await fetch(`${JUPITER_API_BASE}/swap`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      quoteResponse: quote,
      userPublicKey,
      wrapAndUnwrapSol: true,
      prioritizationFeeLamports: 'auto',
    }),
  });

  if (!response.ok) {
    const error = await response.text();
    throw new Error(`Jupiter swap build error: ${response.status} - ${error}`);
  }

  const swapResponse: JupiterSwapResponse = await response.json();
  return swapResponse;
}

/**
 * Convert smallest unit amount to human-readable format
 * @param amount - Amount in smallest unit (lamports, etc.)
 * @param token - Token symbol
 * @returns Human-readable amount
 */
export function formatTokenAmount(amount: string, token: string): string {
  const decimals = TOKEN_DECIMALS[token] || 9;
  const numAmount = parseFloat(amount);
  const formatted = numAmount / Math.pow(10, decimals);
  return formatted.toFixed(decimals);
}

/**
 * Calculate price per token
 * @param inAmount - Input amount in smallest unit
 * @param outAmount - Output amount in smallest unit
 * @param fromToken - Source token symbol
 * @param toToken - Destination token symbol
 * @returns Price as string
 */
export function calculatePrice(
  inAmount: string,
  outAmount: string,
  fromToken: string,
  toToken: string
): string {
  const fromDecimals = TOKEN_DECIMALS[fromToken] || 9;
  const toDecimals = TOKEN_DECIMALS[toToken] || 9;
  
  const inAmountHuman = parseFloat(inAmount) / Math.pow(10, fromDecimals);
  const outAmountHuman = parseFloat(outAmount) / Math.pow(10, toDecimals);
  
  const price = outAmountHuman / inAmountHuman;
  return price.toFixed(6);
}
