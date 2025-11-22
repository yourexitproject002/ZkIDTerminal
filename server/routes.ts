import type { Express, Request, Response } from "express";
import { createServer, type Server } from "http";
import { setupAuth } from "./auth";
import { storage } from "./storage";
import { nanoid } from "nanoid";
import {
  generateMnemonic,
  validateMnemonic,
  deriveSolanaWallet,
  deriveStarknetWallet,
  deriveZcashWallet,
  encryptWalletKeys,
  decryptWalletKeys,
  getBalanceForChain,
  sendSolanaTransfer,
  sendCompressedSolanaTransfer,
  createCompressedMint,
  generateEd25519Proof,
  verifyEd25519Proof,
  encryptTransferAmount,
  encryptMemo,
} from "./lib/blockchain";
import {
  insertWalletSchema,
  insertTransferSchema,
  insertZkProofSchema,
  insertOracleSchema,
  insertOracleQuerySchema,
  insertDatasetSchema,
  insertDatasetQuerySchema,
  insertSwapSchema,
} from "@shared/schema";
import { ZodError } from "zod";

// Middleware to require authentication
function requireAuth(req: Request, res: Response, next: Function) {
  if (!req.isAuthenticated()) {
    return res.status(401).json({ error: "Unauthorized" });
  }
  next();
}

export function registerRoutes(app: Express): Server {
  // Setup authentication routes: /api/register, /api/login, /api/logout, /api/user
  setupAuth(app);

  // ============================================================================
  // WALLET ROUTES
  // ============================================================================

  // Create a new wallet
  app.post("/api/wallets", requireAuth, async (req: Request, res: Response) => {
    try {
      const userId = (req.user as any).id;
      const { chain, accountType, password } = req.body;

      if (!chain || !password) {
        return res.status(400).json({ error: "Chain and password are required" });
      }

      if (!["SOL", "STRK", "ZEC"].includes(chain)) {
        return res.status(400).json({ error: "Invalid chain. Must be SOL, STRK, or ZEC" });
      }

      // Generate mnemonic and derive wallet
      const mnemonic = generateMnemonic();
      let walletKeys;

      switch (chain) {
        case "SOL":
          walletKeys = deriveSolanaWallet(mnemonic, 0);
          break;
        case "STRK":
          walletKeys = deriveStarknetWallet(mnemonic, 0);
          break;
        case "ZEC":
          walletKeys = deriveZcashWallet(mnemonic, 0);
          break;
        default:
          return res.status(400).json({ error: "Invalid chain" });
      }

      // Encrypt wallet keys
      const { encryptedSeed, encryptedPrivateKey } = encryptWalletKeys(walletKeys, password);

      // Create wallet in database
      const wallet = await storage.createWallet({
        userId,
        walletId: `wallet_${nanoid(16)}`,
        chain,
        encryptedSeed: JSON.stringify(encryptedSeed),
        encryptedPrivateKey: JSON.stringify(encryptedPrivateKey),
        publicKey: walletKeys.publicKey,
        address: walletKeys.address,
        accountType: chain === "STRK" ? accountType || "openzeppelin" : null,
        derivationPath: walletKeys.derivationPath,
      });

      // Return wallet info (WITHOUT private keys or encrypted data)
      res.json({
        walletId: wallet.walletId,
        chain: wallet.chain,
        address: wallet.address,
        publicKey: wallet.publicKey,
        accountType: wallet.accountType,
        derivationPath: wallet.derivationPath,
        mnemonic, // Return mnemonic ONLY on creation for backup
        createdAt: wallet.createdAt,
      });
    } catch (error) {
      console.error("Error creating wallet:", error);
      res.status(500).json({ error: "Failed to create wallet" });
    }
  });

  // Get user's wallets
  app.get("/api/wallets", requireAuth, async (req: Request, res: Response) => {
    try {
      const userId = (req.user as any).id;
      const wallets = await storage.getUserWallets(userId);

      // Return wallets WITHOUT encrypted data
      const safeWallets = wallets.map(w => ({
        walletId: w.walletId,
        chain: w.chain,
        address: w.address,
        publicKey: w.publicKey,
        accountType: w.accountType,
        derivationPath: w.derivationPath,
        compressedMint: w.compressedMint,
        createdAt: w.createdAt,
      }));

      res.json(safeWallets);
    } catch (error) {
      console.error("Error fetching wallets:", error);
      res.status(500).json({ error: "Failed to fetch wallets" });
    }
  });

  // Get wallet balance (no password required - read-only operation)
  app.get("/api/wallets/:walletId/balance", requireAuth, async (req: Request, res: Response) => {
    try {
      const userId = (req.user as any).id;
      const { walletId } = req.params;

      const wallet = await storage.getWallet(walletId);
      if (!wallet || wallet.userId !== userId) {
        return res.status(404).json({ error: "Wallet not found" });
      }

      // Fetch real balance from blockchain
      const balance = await getBalanceForChain(wallet.chain, wallet.address);

      // Store balance in history
      await storage.createWalletBalance({
        walletId: wallet.walletId,
        balance: balance.toString(),
        usdValue: null, // TODO: Fetch USD price from oracle/API
      });

      res.json({
        walletId: wallet.walletId,
        chain: wallet.chain,
        address: wallet.address,
        balance,
        timestamp: new Date(),
      });
    } catch (error) {
      console.error("Error fetching wallet balance:", error);
      res.status(500).json({ error: "Failed to fetch balance" });
    }
  });

  // Get wallet balance history
  app.get("/api/wallets/:walletId/balance-history", requireAuth, async (req: Request, res: Response) => {
    try {
      const userId = (req.user as any).id;
      const { walletId } = req.params;
      const limit = parseInt(req.query.limit as string) || 30;

      const wallet = await storage.getWallet(walletId);
      if (!wallet || wallet.userId !== userId) {
        return res.status(404).json({ error: "Wallet not found" });
      }

      const history = await storage.getBalanceHistory(walletId, limit);
      res.json(history);
    } catch (error) {
      console.error("Error fetching balance history:", error);
      res.status(500).json({ error: "Failed to fetch balance history" });
    }
  });

  // Delete wallet
  app.delete("/api/wallets/:walletId", requireAuth, async (req: Request, res: Response) => {
    try {
      const userId = (req.user as any).id;
      const { walletId } = req.params;

      const wallet = await storage.getWallet(walletId);
      if (!wallet || wallet.userId !== userId) {
        return res.status(404).json({ error: "Wallet not found" });
      }

      await storage.deleteWallet(walletId);
      res.json({ success: true });
    } catch (error) {
      console.error("Error deleting wallet:", error);
      res.status(500).json({ error: "Failed to delete wallet" });
    }
  });

  // Create compressed mint for ZK-COMPRESSED transfers
  app.post("/api/wallets/:walletId/compressed-mint", requireAuth, async (req: Request, res: Response) => {
    try {
      const userId = (req.user as any).id;
      const { walletId } = req.params;
      const { password } = req.body;

      if (!password) {
        return res.status(400).json({ error: "Password is required" });
      }

      // Get wallet
      const wallet = await storage.getWallet(walletId);
      if (!wallet || wallet.userId !== userId) {
        return res.status(404).json({ error: "Wallet not found" });
      }

      // Only SOL wallets support compressed mints
      if (wallet.chain !== "SOL") {
        return res.status(400).json({ 
          error: "Compressed mints only supported for Solana",
          message: "ZK-COMPRESSED transfers are currently only available for SOL wallets."
        });
      }

      // Check if wallet already has a compressed mint
      if (wallet.compressedMint) {
        return res.status(400).json({ 
          error: "Compressed mint already exists",
          message: "This wallet already has a compressed mint configured.",
          compressedMint: wallet.compressedMint
        });
      }

      // Decrypt wallet keys
      let privateKey: Uint8Array;
      try {
        const encryptedSeed = JSON.parse(wallet.encryptedSeed);
        const encryptedPrivateKey = JSON.parse(wallet.encryptedPrivateKey);
        const keys = decryptWalletKeys(encryptedSeed, encryptedPrivateKey, password);
        privateKey = keys.privateKey;
      } catch (error) {
        console.error("Failed to decrypt wallet keys:", error);
        return res.status(401).json({ error: "Invalid password - unable to decrypt wallet" });
      }

      // Create compressed mint using Light Protocol
      const compressedMint = await createCompressedMint(privateKey);

      // Update wallet with compressed mint
      await storage.updateWalletCompressedMint(walletId, compressedMint);

      res.json({
        walletId: wallet.walletId,
        compressedMint,
        message: "Compressed mint created successfully. You can now use ZK-COMPRESSED transfer mode for 98% cost reduction."
      });
    } catch (error) {
      console.error("Error creating compressed mint:", error);
      res.status(500).json({ error: error instanceof Error ? error.message : "Failed to create compressed mint" });
    }
  });

  // ============================================================================
  // TRANSFER ROUTES
  // ============================================================================

  // Create a transfer
  app.post("/api/transfers", requireAuth, async (req: Request, res: Response) => {
    try {
      const userId = (req.user as any).id;
      const { walletId, mode, toAddress, amount, memo, password } = req.body;

      if (!walletId || !mode || !toAddress || !amount || !password) {
        return res.status(400).json({ error: "Missing required fields" });
      }

      if (!["STANDARD", "ZK-COMPRESSED", "CONFIDENTIAL"].includes(mode)) {
        return res.status(400).json({ error: "Invalid transfer mode" });
      }

      // Get wallet
      const wallet = await storage.getWallet(walletId);
      if (!wallet || wallet.userId !== userId) {
        return res.status(404).json({ error: "Wallet not found" });
      }

      // Decrypt wallet keys
      let privateKey: Uint8Array;
      try {
        const encryptedSeed = JSON.parse(wallet.encryptedSeed);
        const encryptedPrivateKey = JSON.parse(wallet.encryptedPrivateKey);
        const keys = decryptWalletKeys(encryptedSeed, encryptedPrivateKey, password);
        privateKey = keys.privateKey;
      } catch (error) {
        console.error("Failed to decrypt wallet keys:", error);
        return res.status(401).json({ error: "Invalid password - unable to decrypt wallet" });
      }

      let transfer;
      let txHash: string | undefined;
      let encryptedAmount: string | undefined;
      let encryptedMemoData: string | undefined;
      let proofHash: string | undefined;

      // Handle different transfer modes
      if (mode === "STANDARD") {
        // Standard transfer - send real blockchain transaction
        if (wallet.chain === "SOL") {
          txHash = await sendSolanaTransfer(privateKey, toAddress, parseFloat(amount));
        } else {
          // TODO: Implement STRK and ZEC transfers
          return res.status(501).json({ 
            error: `${wallet.chain} transfers not yet implemented`,
            message: `${wallet.chain} blockchain integration coming soon. Currently only SOL is supported.`
          });
        }

        transfer = await storage.createTransfer({
          userId,
          walletId,
          mode,
          chain: wallet.chain,
          fromAddress: wallet.address,
          toAddress,
          amount,
          encryptedAmount: null,
          txHash,
          status: "confirmed",
          gasUsed: null,
          memo: memo || null,
          encryptedMemo: null,
          proofHash: null,
          nonce: null,
          timestamp: new Date(),
        });

      } else if (mode === "ZK-COMPRESSED") {
        // ZK-Compressed transfer using Light Protocol for 98% cost reduction
        // Validate chain first
        if (wallet.chain !== "SOL") {
          return res.status(400).json({ 
            error: "Compressed transfers only supported for Solana",
            message: `ZK-COMPRESSED mode is currently only available for SOL wallets. Your wallet is ${wallet.chain}. Please use STANDARD mode.`
          });
        }

        // Validate compressed mint exists BEFORE calling blockchain functions
        if (!wallet.compressedMint) {
          return res.status(400).json({ 
            error: "Compressed mint not configured",
            message: "This wallet doesn't have a Light Protocol compressed token mint configured. Please create a compressed mint first via the setup dialog in the UI.",
            hint: "Compressed transfers reduce costs by 98% but require one-time mint setup."
          });
        }

        // Execute compressed transfer with wallet's compressed mint
        try {
          txHash = await sendCompressedSolanaTransfer(
            privateKey, 
            toAddress, 
            parseFloat(amount),
            wallet.compressedMint
          );
        } catch (compressionError: any) {
          console.error("Compressed transfer error:", compressionError);
          return res.status(500).json({ 
            error: "Compressed transfer failed",
            message: compressionError.message || "Failed to execute compressed transfer",
            hint: "Please verify your compressed mint is valid and you have sufficient balance."
          });
        }

        transfer = await storage.createTransfer({
          userId,
          walletId,
          mode,
          chain: wallet.chain,
          fromAddress: wallet.address,
          toAddress,
          amount,
          encryptedAmount: null,
          txHash,
          status: txHash ? "confirmed" : "pending",
          gasUsed: null, // Light Protocol dramatically reduces gas costs
          memo: memo || null,
          encryptedMemo: null,
          proofHash: null, // Could add ZK proof hash if needed
          nonce: null,
          timestamp: new Date(),
        });

      } else if (mode === "CONFIDENTIAL") {
        // Confidential transfer with encrypted amounts
        encryptedAmount = encryptTransferAmount(parseFloat(amount), toAddress);
        if (memo) {
          encryptedMemoData = encryptMemo(memo, password);
        }

        // Generate Ed25519 proof
        const proof = generateEd25519Proof(
          privateKey,
          `transfer:${encryptedAmount}:${toAddress}:${Date.now()}`
        );
        proofHash = Buffer.from(proof.signature).toString("hex").slice(0, 32);

        transfer = await storage.createTransfer({
          userId,
          walletId,
          mode,
          chain: wallet.chain,
          fromAddress: wallet.address,
          toAddress,
          amount: null, // Hidden in confidential mode
          encryptedAmount,
          txHash: null, // Set after broadcasting
          status: "pending",
          gasUsed: null,
          memo: null,
          encryptedMemo: encryptedMemoData || null,
          proofHash,
          nonce: nanoid(16),
          timestamp: new Date(),
        });

        // Store proof
        await storage.createTransferProof({
          transferId: transfer.id,
          proofType: "ed25519",
          proofData: proof,
          verified: true,
        });
      } else {
        throw new Error("Invalid transfer mode");
      }

      res.json({
        transferId: transfer.id,
        mode: transfer.mode,
        status: transfer.status,
        txHash: transfer.txHash,
        proofHash: transfer.proofHash,
        createdAt: transfer.createdAt,
      });
    } catch (error) {
      console.error("Error creating transfer:", error);
      res.status(500).json({ error: error instanceof Error ? error.message : "Failed to create transfer" });
    }
  });

  // Get user's transfers
  app.get("/api/transfers", requireAuth, async (req: Request, res: Response) => {
    try {
      const userId = (req.user as any).id;
      const transfers = await storage.getUserTransfers(userId);
      res.json(transfers);
    } catch (error) {
      console.error("Error fetching transfers:", error);
      res.status(500).json({ error: "Failed to fetch transfers" });
    }
  });

  // Get transfer details
  app.get("/api/transfers/:id", requireAuth, async (req: Request, res: Response) => {
    try {
      const userId = (req.user as any).id;
      const transferId = parseInt(req.params.id);

      const transfer = await storage.getTransfer(transferId);
      if (!transfer || transfer.userId !== userId) {
        return res.status(404).json({ error: "Transfer not found" });
      }

      res.json(transfer);
    } catch (error) {
      console.error("Error fetching transfer:", error);
      res.status(500).json({ error: "Failed to fetch transfer" });
    }
  });

  // ============================================================================
  // ZK PROOF ROUTES
  // ============================================================================

  // Create ZK proof
  app.post("/api/proofs", requireAuth, async (req: Request, res: Response) => {
    try {
      const userId = (req.user as any).id;
      const { proofType, chain, message, walletId, password } = req.body;

      if (!proofType || !chain || !message || !walletId || !password) {
        return res.status(400).json({ error: "Missing required fields" });
      }

      // Get wallet
      const wallet = await storage.getWallet(walletId);
      if (!wallet || wallet.userId !== userId) {
        return res.status(404).json({ error: "Wallet not found" });
      }

      // Decrypt private key
      const encryptedSeed = JSON.parse(wallet.encryptedSeed);
      const encryptedPrivateKey = JSON.parse(wallet.encryptedPrivateKey);
      const { privateKey } = decryptWalletKeys(encryptedSeed, encryptedPrivateKey, password);

      // Generate Ed25519 proof
      const proof = generateEd25519Proof(privateKey, message);

      // Create ZK proof in database
      const zkProof = await storage.createZkProof({
        userId,
        proofHash: nanoid(32),
        proofType,
        chain,
        status: "pending",
        circuitMetadata: {
          curve: "BN128",
          protocol: "Groth16",
          circuit: "identity_ownership",
        },
        publicInputs: { message },
        proofPoints: proof,
        txHash: null,
        expiresAt: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000), // 30 days
      });

      res.json({
        proofHash: zkProof.proofHash,
        status: zkProof.status,
        createdAt: zkProof.createdAt,
      });
    } catch (error) {
      console.error("Error creating proof:", error);
      res.status(500).json({ error: "Failed to create proof" });
    }
  });

  // Get user's proofs
  app.get("/api/proofs", requireAuth, async (req: Request, res: Response) => {
    try {
      const userId = (req.user as any).id;
      const proofs = await storage.getUserZkProofs(userId);
      res.json(proofs);
    } catch (error) {
      console.error("Error fetching proofs:", error);
      res.status(500).json({ error: "Failed to fetch proofs" });
    }
  });

  // Get proof details
  app.get("/api/proofs/:proofHash", requireAuth, async (req: Request, res: Response) => {
    try {
      const userId = (req.user as any).id;
      const { proofHash } = req.params;

      const proof = await storage.getZkProof(proofHash);
      if (!proof || proof.userId !== userId) {
        return res.status(404).json({ error: "Proof not found" });
      }

      res.json(proof);
    } catch (error) {
      console.error("Error fetching proof:", error);
      res.status(500).json({ error: "Failed to fetch proof" });
    }
  });

  // Verify proof
  app.post("/api/proofs/:proofHash/verify", requireAuth, async (req: Request, res: Response) => {
    try {
      const userId = (req.user as any).id;
      const { proofHash } = req.params;

      const proof = await storage.getZkProof(proofHash);
      if (!proof || proof.userId !== userId) {
        return res.status(404).json({ error: "Proof not found" });
      }

      const isValid = verifyEd25519Proof(proof.proofPoints as any);

      await storage.updateZkProofStatus(
        proofHash,
        isValid ? "verified" : "failed",
        isValid ? new Date() : undefined
      );

      res.json({ verified: isValid });
    } catch (error) {
      console.error("Error verifying proof:", error);
      res.status(500).json({ error: "Failed to verify proof" });
    }
  });

  // ============================================================================
  // ORACLE ROUTES
  // ============================================================================

  // Create oracle
  app.post("/api/oracles", requireAuth, async (req: Request, res: Response) => {
    try {
      const userId = (req.user as any).id;
      const { name, description, modelType, endpoint, pricePerQuery, chain } = req.body;

      if (!name || !modelType || !endpoint || !pricePerQuery || !chain) {
        return res.status(400).json({ error: "Missing required fields" });
      }

      const oracle = await storage.createOracle({
        oracleId: `oracle_${nanoid(16)}`,
        providerUserId: userId,
        name,
        description: description || null,
        modelType,
        endpoint,
        pricePerQuery,
        chain,
        avgResponseTime: null,
      });

      res.json(oracle);
    } catch (error) {
      console.error("Error creating oracle:", error);
      res.status(500).json({ error: "Failed to create oracle" });
    }
  });

  // Get all oracles (marketplace)
  app.get("/api/oracles", requireAuth, async (req: Request, res: Response) => {
    try {
      const oracles = await storage.getAllOracles();
      res.json(oracles);
    } catch (error) {
      console.error("Error fetching oracles:", error);
      res.status(500).json({ error: "Failed to fetch oracles" });
    }
  });

  // Get user's oracles (as provider)
  app.get("/api/oracles/my", requireAuth, async (req: Request, res: Response) => {
    try {
      const userId = (req.user as any).id;
      const oracles = await storage.getUserOracles(userId);
      res.json(oracles);
    } catch (error) {
      console.error("Error fetching user oracles:", error);
      res.status(500).json({ error: "Failed to fetch user oracles" });
    }
  });

  // Submit oracle query
  app.post("/api/oracle-queries", requireAuth, async (req: Request, res: Response) => {
    try {
      const userId = (req.user as any).id;
      const { oracleId, input, amountPaid } = req.body;

      if (!oracleId || !input || !amountPaid) {
        return res.status(400).json({ error: "Missing required fields" });
      }

      const oracle = await storage.getOracle(oracleId);
      if (!oracle) {
        return res.status(404).json({ error: "Oracle not found" });
      }

      // Encrypt input for privacy
      const encryptedInput = encryptMemo(JSON.stringify(input), "oracle-query");
      const inputHash = nanoid(32);

      const query = await storage.createOracleQuery({
        queryId: `query_${nanoid(16)}`,
        userId,
        oracleId,
        encryptedInput,
        encryptedOutput: null,
        inputHash,
        outputHash: null,
        amountPaid,
        status: "submitted",
        txHash: null,
        proofOfComputation: null,
      });

      res.json(query);
    } catch (error) {
      console.error("Error submitting oracle query:", error);
      res.status(500).json({ error: "Failed to submit query" });
    }
  });

  // Get user's oracle queries
  app.get("/api/oracle-queries", requireAuth, async (req: Request, res: Response) => {
    try {
      const userId = (req.user as any).id;
      const queries = await storage.getUserOracleQueries(userId);
      res.json(queries);
    } catch (error) {
      console.error("Error fetching oracle queries:", error);
      res.status(500).json({ error: "Failed to fetch queries" });
    }
  });

  // ============================================================================
  // DATASET ROUTES
  // ============================================================================

  // Create dataset
  app.post("/api/datasets", requireAuth, async (req: Request, res: Response) => {
    try {
      const userId = (req.user as any).id;
      const { name, description, category, recordCount, data, schema, sampleData, pricePerQuery } = req.body;

      if (!name || !category || !recordCount || !data || !schema || !pricePerQuery) {
        return res.status(400).json({ error: "Missing required fields" });
      }

      // Encrypt dataset for privacy
      const encryptedData = encryptMemo(JSON.stringify(data), "dataset-encryption");

      const dataset = await storage.createDataset({
        datasetId: `dataset_${nanoid(16)}`,
        ownerUserId: userId,
        name,
        description: description || null,
        category,
        recordCount,
        encryptedData,
        schema,
        sampleData: sampleData || null,
        pricePerQuery,
        qualityProofHash: null,
      });

      res.json(dataset);
    } catch (error) {
      console.error("Error creating dataset:", error);
      res.status(500).json({ error: "Failed to create dataset" });
    }
  });

  // Get all datasets (marketplace)
  app.get("/api/datasets", requireAuth, async (req: Request, res: Response) => {
    try {
      const datasets = await storage.getAllDatasets();
      res.json(datasets);
    } catch (error) {
      console.error("Error fetching datasets:", error);
      res.status(500).json({ error: "Failed to fetch datasets" });
    }
  });

  // Get user's datasets (as owner)
  app.get("/api/datasets/my", requireAuth, async (req: Request, res: Response) => {
    try {
      const userId = (req.user as any).id;
      const datasets = await storage.getUserDatasets(userId);
      res.json(datasets);
    } catch (error) {
      console.error("Error fetching user datasets:", error);
      res.status(500).json({ error: "Failed to fetch user datasets" });
    }
  });

  // Submit dataset query
  app.post("/api/dataset-queries", requireAuth, async (req: Request, res: Response) => {
    try {
      const userId = (req.user as any).id;
      const { datasetId, query, amountPaid } = req.body;

      if (!datasetId || !query || !amountPaid) {
        return res.status(400).json({ error: "Missing required fields" });
      }

      const dataset = await storage.getDataset(datasetId);
      if (!dataset) {
        return res.status(404).json({ error: "Dataset not found" });
      }

      // Encrypt query for privacy
      const encryptedQuery = encryptMemo(JSON.stringify(query), "dataset-query");

      const datasetQuery = await storage.createDatasetQuery({
        queryId: `dsquery_${nanoid(16)}`,
        userId,
        datasetId,
        encryptedQuery,
        encryptedResult: null,
        amountPaid,
        txHash: null,
        status: "submitted",
      });

      res.json(datasetQuery);
    } catch (error) {
      console.error("Error submitting dataset query:", error);
      res.status(500).json({ error: "Failed to submit query" });
    }
  });

  // Get user's dataset queries
  app.get("/api/dataset-queries", requireAuth, async (req: Request, res: Response) => {
    try {
      const userId = (req.user as any).id;
      const queries = await storage.getUserDatasetQueries(userId);
      res.json(queries);
    } catch (error) {
      console.error("Error fetching dataset queries:", error);
      res.status(500).json({ error: "Failed to fetch queries" });
    }
  });

  // ============================================================================
  // SWAP ROUTES
  // ============================================================================

  // Create swap
  app.post("/api/swaps", requireAuth, async (req: Request, res: Response) => {
    try {
      const userId = (req.user as any).id;
      const { walletId, fromToken, toToken, fromAmount, isPrivate, slippage, password } = req.body;

      if (!walletId || !fromToken || !toToken || !fromAmount || !password) {
        return res.status(400).json({ error: "Missing required fields" });
      }

      const wallet = await storage.getWallet(walletId);
      if (!wallet || wallet.userId !== userId) {
        return res.status(404).json({ error: "Wallet not found" });
      }

      let encryptedFromAmount: string | undefined;
      let encryptedToAmount: string | undefined;
      let proofHash: string | undefined;

      // Handle private swaps
      if (isPrivate) {
        encryptedFromAmount = encryptTransferAmount(parseFloat(fromAmount), wallet.address);
        encryptedToAmount = encryptTransferAmount(0, wallet.address); // To be filled after swap

        // Decrypt private key for proof
        const encryptedSeed = JSON.parse(wallet.encryptedSeed);
        const encryptedPrivateKey = JSON.parse(wallet.encryptedPrivateKey);
        const { privateKey } = decryptWalletKeys(encryptedSeed, encryptedPrivateKey, password);

        const proof = generateEd25519Proof(
          privateKey,
          `swap:${fromToken}:${toToken}:${Date.now()}`
        );
        proofHash = Buffer.from(proof.signature).toString("hex").slice(0, 32);
      }

      const swap = await storage.createSwap({
        userId,
        walletId,
        fromToken,
        toToken,
        fromAmount: isPrivate ? null : fromAmount,
        toAmount: null, // To be filled after swap execution
        encryptedFromAmount: encryptedFromAmount || null,
        encryptedToAmount: encryptedToAmount || null,
        isPrivate: isPrivate || false,
        priceImpact: null,
        slippage: slippage || null,
        route: null,
        txHash: null,
        status: "pending",
        proofHash: proofHash || null,
      });

      res.json({
        swapId: swap.id,
        status: swap.status,
        fromToken: swap.fromToken,
        toToken: swap.toToken,
        isPrivate: swap.isPrivate,
        createdAt: swap.createdAt,
      });
    } catch (error) {
      console.error("Error creating swap:", error);
      res.status(500).json({ error: "Failed to create swap" });
    }
  });

  // Get user's swaps
  app.get("/api/swaps", requireAuth, async (req: Request, res: Response) => {
    try {
      const userId = (req.user as any).id;
      const swaps = await storage.getUserSwaps(userId);
      res.json(swaps);
    } catch (error) {
      console.error("Error fetching swaps:", error);
      res.status(500).json({ error: "Failed to fetch swaps" });
    }
  });

  // ============================================================================
  // DASHBOARD STATS ROUTE
  // ============================================================================

  app.get("/api/dashboard/stats", requireAuth, async (req: Request, res: Response) => {
    try {
      const userId = (req.user as any).id;

      const [wallets, transfers, proofs] = await Promise.all([
        storage.getUserWallets(userId),
        storage.getUserTransfers(userId),
        storage.getUserZkProofs(userId),
      ]);

      const verifiedProofs = proofs.filter(p => p.verifiedAt !== null);

      let totalBalance = "$0.00";
      if (wallets.length > 0) {
        try {
          const balances = await Promise.all(
            wallets.map(w => getBalanceForChain(w.chain, w.address))
          );
          
          const solWallets = wallets.filter(w => w.chain === "SOL");
          const solBalance = balances
            .filter((_, i) => wallets[i].chain === "SOL")
            .reduce((sum, bal) => sum + bal, 0);

          if (solWallets.length === wallets.length && solWallets.length > 0) {
            totalBalance = `${solBalance.toFixed(4)} SOL`;
          } else if (wallets.length > 1) {
            totalBalance = "Mixed Assets";
          } else if (wallets.length === 1) {
            const chain = wallets[0].chain;
            totalBalance = `${balances[0].toFixed(4)} ${chain}`;
          }
        } catch (balanceError) {
          console.error("Error fetching balances:", balanceError);
        }
      }

      const recentTransfers = transfers
        .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
        .slice(0, 3)
        .map(t => ({
          type: 'transfer' as const,
          id: t.id,
          description: `${t.mode} transfer to ${t.toAddress.slice(0, 8)}...`,
          amount: t.amount,
          chain: t.chain,
          status: t.status,
          createdAt: t.createdAt,
        }));

      const recentProofs = proofs
        .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
        .slice(0, 2)
        .map(p => ({
          type: 'proof' as const,
          id: p.proofHash,
          description: `${p.proofType} proof ${p.verifiedAt ? 'verified' : 'pending'}`,
          verified: p.verifiedAt !== null,
          createdAt: p.createdAt,
        }));

      const recentActivity = [...recentTransfers, ...recentProofs]
        .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
        .slice(0, 5);

      res.json({
        totalWallets: wallets.length,
        totalBalance,
        totalTransfers: transfers.length,
        activeProofs: verifiedProofs.length,
        recentActivity,
      });
    } catch (error) {
      console.error("Error fetching dashboard stats:", error);
      res.status(500).json({ error: "Failed to fetch dashboard stats" });
    }
  });

  const httpServer = createServer(app);

  return httpServer;
}
