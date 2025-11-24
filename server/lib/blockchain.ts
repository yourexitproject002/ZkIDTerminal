import { Connection, PublicKey, LAMPORTS_PER_SOL, Keypair, Transaction, SystemProgram, sendAndConfirmTransaction } from "@solana/web3.js";
import { generateMnemonic as genMnemonic, mnemonicToSeedSync, validateMnemonic as validMnemonic } from "@scure/bip39";
import { wordlist } from "@scure/bip39/wordlists/english.js";
import { HDKey } from "@scure/bip32";
import { encrypt, decrypt, deriveKey, type EncryptedData } from "./crypto";
import nacl from "tweetnacl";
import { RpcProvider, Account, ec, hash, CallData, uint256 } from "starknet";
import { sha256 } from "@noble/hashes/sha2.js";
import { 
  addressFromPublicKey as zcashAddressFromPublicKey, 
  validateAddress as zcashValidateAddress
} from "@mayaprotocol/zcash-ts";

export const SOLANA_RPC_URL = process.env.SOLANA_RPC_URL || "https://api.mainnet-beta.solana.com";
const connection = new Connection(SOLANA_RPC_URL, "confirmed");

export const STARKNET_RPC_URL = process.env.STARKNET_RPC_URL || "https://rpc.starknet-mainnet.lava.build";
const starknetProvider = new RpcProvider({ nodeUrl: STARKNET_RPC_URL });

// Zcash RPC Configuration
export const ZCASH_RPC_HOST = process.env.ZCASH_RPC_HOST || "localhost";
export const ZCASH_RPC_PORT = parseInt(process.env.ZCASH_RPC_PORT || "8232");
export const ZCASH_RPC_USER = process.env.ZCASH_RPC_USER || "";
export const ZCASH_RPC_PASSWORD = process.env.ZCASH_RPC_PASSWORD || "";
export const ZCASH_NETWORK = process.env.ZCASH_NETWORK || "mainnet";

// ============================================================================
// BIP39 SEED GENERATION
// ============================================================================

export function generateMnemonic(): string {
  return genMnemonic(wordlist, 128); // 12 words
}

export function validateMnemonic(mnemonic: string): boolean {
  return validMnemonic(mnemonic, wordlist);
}

export function mnemonicToSeed(mnemonic: string): Uint8Array {
  return mnemonicToSeedSync(mnemonic);
}

// ============================================================================
// WALLET DERIVATION
// ============================================================================

export interface WalletKeys {
  mnemonic: string;
  seed: Uint8Array;
  privateKey: Uint8Array;
  publicKey: string;
  address: string;
  derivationPath: string;
}

export function deriveSolanaWallet(mnemonic: string, accountIndex: number = 0): WalletKeys {
  const seed = mnemonicToSeed(mnemonic);
  const derivationPath = `m/44'/501'/${accountIndex}'/0'`; // Solana BIP44 path
  
  const hd = HDKey.fromMasterSeed(seed);
  const childKey = hd.derive(derivationPath);
  
  if (!childKey.privateKey) {
    throw new Error("Failed to derive private key");
  }

  const keypair = Keypair.fromSeed(childKey.privateKey.slice(0, 32));
  
  return {
    mnemonic,
    seed,
    privateKey: keypair.secretKey,
    publicKey: keypair.publicKey.toBase58(),
    address: keypair.publicKey.toBase58(),
    derivationPath,
  };
}

export function deriveStarknetWallet(
  mnemonic: string, 
  accountIndex: number = 0,
  accountType: "openzeppelin" | "argent" = "openzeppelin"
): WalletKeys {
  const seed = mnemonicToSeed(mnemonic);
  const derivationPath = `m/44'/9004'/${accountIndex}'/0/0`; // Starknet BIP44 path
  
  const hd = HDKey.fromMasterSeed(seed);
  const childKey = hd.derive(derivationPath);
  
  if (!childKey.privateKey) {
    throw new Error("Failed to derive private key");
  }

  // CRITICAL: Reduce private key modulo Starknet curve order to ensure validity
  // Starknet uses STARK curve, not secp256k1, so BIP32 keys may exceed curve order
  const rawPrivateKey = Buffer.from(childKey.privateKey).toString("hex");
  
  // Use hash utility to safely reduce key within curve bounds
  // This ensures: 1 <= privateKey < CURVE_ORDER
  const grindKey = (baseKey: string): string => {
    const curveOrder = BigInt("0x0800000000000011000000000000000000000000000000000000000000000001");
    let key = BigInt(`0x${baseKey}`);
    
    // Reduce modulo curve order if needed
    if (key >= curveOrder) {
      key = key % curveOrder;
    }
    
    // Ensure non-zero
    if (key === BigInt(0)) {
      key = BigInt(1);
    }
    
    return key.toString(16).padStart(64, '0');
  };
  
  const validPrivateKey = grindKey(rawPrivateKey);
  
  // Derive Starknet public key using starknet.js elliptic curve
  const publicKey = ec.starkCurve.getStarkKey(`0x${validPrivateKey}`);
  
  // Calculate account contract address (not raw public key!)
  // Starknet uses account abstraction - all accounts are smart contracts
  const accountClassHash = accountType === "openzeppelin"
    ? "0x00e2eb8f5672af4e6a4e8a8f1b44989685e668489b0a25437733756c5a34a1d6" // OpenZeppelin v0.17.0
    : "0x01a736d6ed154502257f02b1ccdf4d9d1089f80811cd6acad48e6b6a9d1f2003"; // Argent v0.3.0
  
  // Constructor calldata contains the public key
  const constructorCalldata = CallData.compile({ publicKey });
  
  // Calculate deterministic account address
  const accountAddress = hash.calculateContractAddressFromHash(
    publicKey,           // salt (using public key as salt)
    accountClassHash,    // contract class hash
    constructorCalldata, // constructor arguments
    0                    // deployer address (0 for counterfactual accounts)
  );
  
  // CRITICAL: Ensure address is padded to 64 hex chars (0x + 64 hex = 66 total)
  // Starknet addresses must be exactly 66 characters for proper validation
  const paddedAddress = `0x${accountAddress.replace(/^0x/, '').padStart(64, '0')}`;
  
  return {
    mnemonic,
    seed,
    privateKey: Buffer.from(validPrivateKey, "hex"),
    publicKey,
    address: paddedAddress, // CORRECT: Padded contract address
    derivationPath,
  };
}

export function deriveZcashWallet(mnemonic: string, accountIndex: number = 0): WalletKeys {
  const seed = mnemonicToSeed(mnemonic);
  const derivationPath = `m/44'/133'/${accountIndex}'/0/0`; // Zcash BIP44 path (coin type 133)
  
  const hd = HDKey.fromMasterSeed(seed);
  const childKey = hd.derive(derivationPath);
  
  if (!childKey.privateKey || !childKey.publicKey) {
    throw new Error("Failed to derive Zcash keys");
  }

  // Generate proper transparent address using @mayaprotocol/zcash-ts
  const address = zcashAddressFromPublicKey(Buffer.from(childKey.publicKey), ZCASH_NETWORK);
  
  // Validate generated address
  if (!zcashValidateAddress(address, ZCASH_NETWORK)) {
    throw new Error("Generated invalid Zcash address");
  }
  
  const publicKeyHex = Buffer.from(childKey.publicKey).toString("hex");
  
  return {
    mnemonic,
    seed,
    privateKey: childKey.privateKey,
    publicKey: publicKeyHex,
    address, // Proper transparent address (t1...)
    derivationPath,
  };
}

// ============================================================================
// WALLET ENCRYPTION
// ============================================================================

export function encryptWalletKeys(
  keys: WalletKeys,
  userPassword: string
): { encryptedSeed: EncryptedData; encryptedPrivateKey: EncryptedData } {
  const seedHex = Buffer.from(keys.seed).toString("hex");
  const privateKeyHex = Buffer.from(keys.privateKey).toString("hex");
  
  const encryptedSeed = encrypt(seedHex, userPassword);
  const encryptedPrivateKey = encrypt(privateKeyHex, userPassword);
  
  return { encryptedSeed, encryptedPrivateKey };
}

export function decryptWalletKeys(
  encryptedSeed: EncryptedData,
  encryptedPrivateKey: EncryptedData,
  userPassword: string
): { seed: Uint8Array; privateKey: Uint8Array } {
  const seedHex = decrypt(encryptedSeed, userPassword);
  const privateKeyHex = decrypt(encryptedPrivateKey, userPassword);
  
  return {
    seed: Uint8Array.from(Buffer.from(seedHex, "hex")),
    privateKey: Uint8Array.from(Buffer.from(privateKeyHex, "hex")),
  };
}

// ============================================================================
// SOLANA BALANCE CHECKING
// ============================================================================

export async function getSolanaBalance(address: string): Promise<number> {
  try {
    const publicKey = new PublicKey(address);
    const balance = await connection.getBalance(publicKey);
    return balance / LAMPORTS_PER_SOL;
  } catch (error) {
    console.error("Error fetching Solana balance:", error);
    return 0;
  }
}

export async function getStarknetBalance(address: string): Promise<number> {
  try {
    // ETH token address on Starknet mainnet
    const ETH_TOKEN_ADDRESS = "0x049d36570d4e46f48e99674bd3fcc84644ddd6b96f7c741b1562b82f9e004dc7";
    
    // Get balance (returns as uint256)
    const result = await starknetProvider.callContract({
      contractAddress: ETH_TOKEN_ADDRESS,
      entrypoint: "balanceOf",
      calldata: CallData.compile({ account: address })
    });
    
    // Convert from uint256 to decimal (18 decimals for ETH)
    const balance = uint256.uint256ToBN({ low: result[0], high: result[1] });
    const balanceInEth = Number(balance) / 1e18;
    
    return balanceInEth;
  } catch (error) {
    console.error("Error fetching Starknet balance:", error);
    return 0;
  }
}

// ============================================================================
// ZCASH RPC INTEGRATION
// ============================================================================

// Base58 encoding for WIF (Wallet Import Format)
function base58Encode(buffer: Buffer): string {
  const ALPHABET = '123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz';
  const base = BigInt(58);
  
  let num = BigInt('0x' + buffer.toString('hex'));
  let encoded = '';
  
  while (num > 0) {
    const remainder = Number(num % base);
    num = num / base;
    encoded = ALPHABET[remainder] + encoded;
  }
  
  // Add '1' for each leading zero byte
  for (let i = 0; i < buffer.length && buffer[i] === 0; i++) {
    encoded = '1' + encoded;
  }
  
  return encoded;
}

// Zcash RPC helper function
async function callZcashRPC(method: string, params: any[] = []): Promise<any> {
  if (!ZCASH_RPC_USER || !ZCASH_RPC_PASSWORD) {
    throw new Error("Zcash RPC credentials not configured. Please set ZCASH_RPC_USER and ZCASH_RPC_PASSWORD environment variables.");
  }

  const rpcUrl = `http://${ZCASH_RPC_HOST}:${ZCASH_RPC_PORT}`;
  const auth = Buffer.from(`${ZCASH_RPC_USER}:${ZCASH_RPC_PASSWORD}`).toString('base64');

  try {
    const response = await fetch(rpcUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Basic ${auth}`
      },
      body: JSON.stringify({
        jsonrpc: '2.0',
        id: Date.now(),
        method,
        params
      })
    });

    if (!response.ok) {
      throw new Error(`RPC request failed: ${response.statusText}`);
    }

    const data = await response.json();
    
    if (data.error) {
      throw new Error(`RPC error: ${data.error.message}`);
    }

    return data.result;
  } catch (error) {
    console.error(`Zcash RPC error (${method}):`, error);
    throw error;
  }
}

export async function getZcashBalance(address: string): Promise<number> {
  try {
    // Check if RPC is configured
    if (!ZCASH_RPC_USER || !ZCASH_RPC_PASSWORD) {
      console.warn("Zcash RPC not configured - returning 0 balance");
      return 0;
    }

    // Validate address format
    if (!zcashValidateAddress(address, ZCASH_NETWORK)) {
      throw new Error("Invalid Zcash address");
    }

    // For transparent addresses (t-addr), use getaddressbalance
    // Note: This requires addressindex=1 in zcash.conf
    const result = await callZcashRPC('getaddressbalance', [{ addresses: [address] }]);
    
    if (!result) {
      return 0;
    }

    // Result contains balance in zatoshis (1 ZEC = 100,000,000 zatoshis)
    const balanceZatoshis = result.balance || 0;
    return balanceZatoshis / 100000000; // Convert to ZEC
  } catch (error) {
    console.error("Error fetching Zcash balance:", error);
    // Return 0 on error instead of throwing (graceful degradation)
    return 0;
  }
}

// ============================================================================
// STARKNET TRANSFERS
// ============================================================================

export async function sendStarknetTransfer(
  fromPrivateKey: Uint8Array,
  fromAddress: string,
  toAddress: string,
  amount: number
): Promise<string> {
  try {
    // Create Account instance using private key
    const privateKeyHex = `0x${Buffer.from(fromPrivateKey).toString("hex")}`;
    const account = new Account(starknetProvider, fromAddress, privateKeyHex);
    
    // ETH token address on Starknet mainnet
    const ETH_TOKEN_ADDRESS = "0x049d36570d4e46f48e99674bd3fcc84644ddd6b96f7c741b1562b82f9e004dc7";
    
    // Convert amount to uint256 (18 decimals for ETH)
    const amountInWei = BigInt(Math.floor(amount * 1e18));
    const amountUint256 = uint256.bnToUint256(amountInWei);
    
    // Build transfer call
    const transferCall = {
      contractAddress: ETH_TOKEN_ADDRESS,
      entrypoint: "transfer",
      calldata: CallData.compile({
        recipient: toAddress,
        amount: amountUint256
      })
    };
    
    // Execute transaction
    const { transaction_hash } = await account.execute(transferCall);
    
    // Wait for transaction confirmation
    await starknetProvider.waitForTransaction(transaction_hash);
    
    return transaction_hash;
  } catch (error) {
    console.error("Error sending Starknet transfer:", error);
    throw error;
  }
}

// ============================================================================
// ZCASH TRANSFERS
// ============================================================================

export async function sendZcashTransfer(
  fromPrivateKey: Uint8Array,
  fromAddress: string,
  toAddress: string,
  amount: number
): Promise<string> {
  try {
    // Validate RPC configuration
    if (!ZCASH_RPC_USER || !ZCASH_RPC_PASSWORD) {
      throw new Error(
        "Zcash RPC not configured. Please set ZCASH_RPC_HOST, ZCASH_RPC_USER, " +
        "and ZCASH_RPC_PASSWORD environment variables."
      );
    }

    // Validate addresses
    if (!zcashValidateAddress(fromAddress, ZCASH_NETWORK)) {
      throw new Error(`Invalid source address: ${fromAddress}`);
    }
    if (!zcashValidateAddress(toAddress, ZCASH_NETWORK)) {
      throw new Error(`Invalid destination address: ${toAddress}`);
    }

    // Convert amount to zatoshis (1 ZEC = 100,000,000 zatoshis)
    // Enforce 8-decimal precision to match Zcash protocol
    const amountZatoshis = Math.floor(amount * 100000000);
    const normalizedAmountZEC = amountZatoshis / 100000000;

    // Get UTXOs for the source address
    const allUtxos = await callZcashRPC('getaddressutxos', [{ addresses: [fromAddress] }]);
    
    if (!allUtxos || allUtxos.length === 0) {
      throw new Error("No UTXOs available for this address. Address may have zero balance.");
    }

    // Estimate fee (conservative estimate: 10,000 zatoshis = 0.0001 ZEC)
    const estimatedFee = 10000;
    const requiredAmount = amountZatoshis + estimatedFee;

    // Select only necessary UTXOs to cover amount + fee
    const selectedUtxos: any[] = [];
    let selectedBalance = 0;
    
    for (const utxo of allUtxos) {
      selectedUtxos.push(utxo);
      selectedBalance += utxo.satoshis;
      
      if (selectedBalance >= requiredAmount) {
        break;
      }
    }
    
    if (selectedBalance < requiredAmount) {
      throw new Error(
        `Insufficient balance. Available: ${selectedBalance / 100000000} ZEC, ` +
        `Required: ${requiredAmount / 100000000} ZEC (including fee)`
      );
    }

    // Build transaction inputs
    const inputs = selectedUtxos.map((utxo: any) => ({
      txid: utxo.txid,
      vout: utxo.outputIndex
    }));

    // Build transaction outputs with exact 8-decimal precision
    // Derive from zatoshis to ensure consistency with selected inputs
    // Convert to number after toFixed(8) for RPC compatibility
    const outputs: { [address: string]: number } = {
      [toAddress]: Number(normalizedAmountZEC.toFixed(8))
    };

    // Calculate change
    const changeZatoshis = selectedBalance - amountZatoshis - estimatedFee;
    if (changeZatoshis > 5000) { // Only add change if > 0.00005 ZEC
      const changeZEC = changeZatoshis / 100000000;
      outputs[fromAddress] = Number(changeZEC.toFixed(8));
    }

    // Create raw transaction
    const rawTx = await callZcashRPC('createrawtransaction', [inputs, outputs]);
    
    if (!rawTx) {
      throw new Error("Failed to create raw transaction");
    }

    // Convert private key to WIF format for RPC signing
    // Zcash mainnet uses 0x80 prefix, testnet uses 0xEF
    const networkByte = ZCASH_NETWORK === 'mainnet' ? 0x80 : 0xEF;
    
    // Handle both 32-byte and 64-byte private keys
    // (64-byte keys may include chain code from HD derivation)
    let privateKeyBytes: Uint8Array;
    if (fromPrivateKey.length === 32) {
      privateKeyBytes = fromPrivateKey;
    } else if (fromPrivateKey.length === 64) {
      // Take first 32 bytes (actual private key, not chain code)
      privateKeyBytes = fromPrivateKey.slice(0, 32);
    } else {
      throw new Error(`Invalid private key length: ${fromPrivateKey.length} bytes (expected 32 or 64)`);
    }
    
    // Build WIF: [network byte] + [32-byte private key] + [0x01 for compressed]
    const extendedKey = Buffer.concat([
      Buffer.from([networkByte]),
      Buffer.from(privateKeyBytes),
      Buffer.from([0x01]) // Compressed public key flag
    ]);
    
    // Double SHA-256 for checksum
    const hash1 = Buffer.from(sha256(extendedKey));
    const hash2 = Buffer.from(sha256(hash1));
    const checksum = hash2.slice(0, 4);
    
    // WIF = base58(extended key + checksum)
    const wifData = Buffer.concat([extendedKey, checksum]);
    const privateKeyWIF = base58Encode(wifData);

    // Build prevtxs array with scriptPubKey and amount for each input
    // This is required by signrawtransactionwithkey to verify signatures
    // Use .toFixed(8) for exact 8-decimal precision then convert to number for RPC
    const prevtxs = selectedUtxos.map((utxo: any) => ({
      txid: utxo.txid,
      vout: utxo.outputIndex,
      scriptPubKey: utxo.script, // hex-encoded scriptPubKey
      amount: Number((utxo.satoshis / 100000000).toFixed(8)) // amount in ZEC as number
    }));

    try {
      // Attempt to sign using signrawtransactionwithkey (zcashd 2.1.0+)
      // Requires WIF key + prevtxs metadata for signature validation
      const signedTxResult = await callZcashRPC('signrawtransactionwithkey', [
        rawTx,
        [privateKeyWIF],
        prevtxs // Required: provides scriptPubKey and amount for each input
      ]);
      
      if (!signedTxResult || !signedTxResult.hex) {
        throw new Error("RPC returned empty signed transaction");
      }
      
      if (!signedTxResult.complete) {
        const errors = signedTxResult.errors || [];
        const errorMsg = errors.length > 0 
          ? errors.map((e: any) => `${e.error || 'Unknown error'} (input ${e.vout || '?'})`).join('; ')
          : "Transaction signing incomplete";
        throw new Error(`Signing failed: ${errorMsg}`);
      }
      
      // Broadcast signed transaction
      const txid = await callZcashRPC('sendrawtransaction', [signedTxResult.hex]);
      
      if (!txid) {
        throw new Error("Transaction broadcast failed - RPC returned empty txid");
      }
      
      return txid;
    } catch (rpcError: any) {
      // Provide helpful error message based on RPC error
      const errorMsg = rpcError?.message || String(rpcError);
      
      if (errorMsg.includes('Method not found') || errorMsg.includes('signrawtransactionwithkey')) {
        throw new Error(
          "Zcash RPC does not support signrawtransactionwithkey. " +
          "Please upgrade to zcashd 2.1.0+ or use a compatible RPC provider."
        );
      }
      
      throw new Error(`Zcash transfer failed: ${errorMsg}`);
    }
  } catch (error: any) {
    const errorMessage = error?.message || String(error);
    console.error("Zcash transfer error:", errorMessage);
    throw new Error(`Zcash transfer failed: ${errorMessage}`);
  }
}

export async function getBalanceForChain(chain: string, address: string): Promise<number> {
  switch (chain) {
    case "SOL":
      return await getSolanaBalance(address);
    case "STRK":
      return await getStarknetBalance(address);
    case "ZEC":
      return await getZcashBalance(address);
    default:
      throw new Error(`Unsupported chain: ${chain}`);
  }
}

// ============================================================================
// SOLANA TRANSFERS
// ============================================================================

export async function sendSolanaTransfer(
  fromPrivateKey: Uint8Array,
  toAddress: string,
  amount: number
): Promise<string> {
  try {
    const fromKeypair = Keypair.fromSecretKey(fromPrivateKey);
    const toPublicKey = new PublicKey(toAddress);
    
    const transaction = new Transaction().add(
      SystemProgram.transfer({
        fromPubkey: fromKeypair.publicKey,
        toPubkey: toPublicKey,
        lamports: Math.floor(amount * LAMPORTS_PER_SOL),
      })
    );
    
    const signature = await sendAndConfirmTransaction(connection, transaction, [fromKeypair]);
    return signature;
  } catch (error) {
    console.error("Error sending Solana transfer:", error);
    throw error;
  }
}

// ============================================================================
// LIGHT PROTOCOL ZK-COMPRESSED TRANSFERS
// ============================================================================

export async function sendCompressedSolanaTransfer(
  fromPrivateKey: Uint8Array,
  toAddress: string,
  amount: number,
  mintAddress?: string
): Promise<string> {
  try {
    // Import Light Protocol SDK
    const { createRpc } = await import("@lightprotocol/stateless.js");
    const { transfer } = await import("@lightprotocol/compressed-token");
    
    // Setup RPC connection with Helius
    const HELIUS_API_KEY = process.env.HELIUS_API_KEY;
    if (!HELIUS_API_KEY) {
      throw new Error("HELIUS_API_KEY not configured. Please add your Helius API key to enable compressed transfers.");
    }
    
    const RPC_ENDPOINT = `https://mainnet.helius-rpc.com/?api-key=${HELIUS_API_KEY}`;
    const connection = createRpc(RPC_ENDPOINT, RPC_ENDPOINT, RPC_ENDPOINT);
    
    const fromKeypair = Keypair.fromSecretKey(fromPrivateKey);
    const toPublicKey = new PublicKey(toAddress);
    
    if (!mintAddress) {
      throw new Error("Compressed SOL transfers require mint address. Please create a compressed token mint first.");
    }
    
    const mintPublicKey = new PublicKey(mintAddress);
    
    // Transfer compressed tokens using Light Protocol
    // Amount should be in token decimals (usually 9 for SOL-equivalent)
    const transferAmount = Math.floor(amount * 1e9);
    
    const signature = await transfer(
      connection,
      fromKeypair,
      mintPublicKey,
      transferAmount,
      fromKeypair,
      toPublicKey
    );
    
    return signature;
  } catch (error) {
    console.error("Error sending compressed transfer:", error);
    throw error;
  }
}

export async function createCompressedMint(
  authorityPrivateKey: Uint8Array
): Promise<string> {
  try {
    // Import Light Protocol SDK
    const { createRpc } = await import("@lightprotocol/stateless.js");
    const { createMint } = await import("@lightprotocol/compressed-token");
    
    // Setup RPC connection with Helius
    const HELIUS_API_KEY = process.env.HELIUS_API_KEY;
    if (!HELIUS_API_KEY) {
      throw new Error("HELIUS_API_KEY not configured. Please add your Helius API key to enable compressed mints.");
    }
    
    const RPC_ENDPOINT = `https://mainnet.helius-rpc.com/?api-key=${HELIUS_API_KEY}`;
    const connection = createRpc(RPC_ENDPOINT, RPC_ENDPOINT, RPC_ENDPOINT);
    
    const authorityKeypair = Keypair.fromSecretKey(authorityPrivateKey);
    
    // Create compressed token mint with Light Protocol
    // Decimals: 9 (same as SOL for compatibility)
    const { mint } = await createMint(
      connection,
      authorityKeypair,
      authorityKeypair.publicKey,
      9
    );
    
    return mint.toBase58();
  } catch (error) {
    console.error("Error creating compressed mint:", error);
    throw error;
  }
}

// ============================================================================
// ZK PROOF GENERATION (Ed25519)
// ============================================================================

export interface Ed25519Proof {
  publicKey: string;
  signature: string;
  message: string;
  timestamp: number;
}

export function generateEd25519Proof(
  privateKey: Uint8Array,
  message: string
): Ed25519Proof {
  const keypair = Keypair.fromSecretKey(privateKey);
  const messageBuffer = Buffer.from(message, "utf-8");
  
  // Sign the message using tweetnacl
  const signature = nacl.sign.detached(messageBuffer, keypair.secretKey);
  
  return {
    publicKey: keypair.publicKey.toBase58(),
    signature: Buffer.from(signature).toString("hex"),
    message,
    timestamp: Date.now(),
  };
}

export function verifyEd25519Proof(proof: Ed25519Proof): boolean {
  try {
    const publicKey = new PublicKey(proof.publicKey);
    const messageBuffer = Buffer.from(proof.message, "utf-8");
    const signatureBuffer = Buffer.from(proof.signature, "hex");
    
    // Verify using tweetnacl
    return nacl.sign.detached.verify(messageBuffer, signatureBuffer, publicKey.toBuffer());
  } catch (error) {
    return false;
  }
}

// ============================================================================
// CONFIDENTIAL TRANSFER ENCRYPTION
// ============================================================================

export function encryptTransferAmount(
  amount: number,
  recipientPublicKey: string
): string {
  // In production, implement proper FHE encryption
  // For now, use AES-256-GCM as placeholder
  const encrypted = encrypt(amount.toString(), recipientPublicKey);
  return `enc_${encrypted.encrypted.slice(0, 20)}`;
}

export function encryptMemo(
  memo: string,
  password: string
): string {
  const encrypted = encrypt(memo, password);
  return `ZKTP|v1|${encrypted.encrypted}`;
}
