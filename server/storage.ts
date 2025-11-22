import {
  type User, type InsertUser,
  type Wallet, type InsertWallet,
  type WalletBalance, type InsertWalletBalance,
  type Transfer, type InsertTransfer,
  type TransferProof, type InsertTransferProof,
  type ZkProof, type InsertZkProof,
  type CrossChainProof, type InsertCrossChainProof,
  type Oracle, type InsertOracle,
  type OracleQuery, type InsertOracleQuery,
  type OracleEarning, type InsertOracleEarning,
  type Dataset, type InsertDataset,
  type DatasetQuery, type InsertDatasetQuery,
  type DatasetEarning, type InsertDatasetEarning,
  type Swap, type InsertSwap,
} from "@shared/schema";
import {
  users, wallets, walletBalances, transfers, transferProofs,
  zkProofs, crossChainProofs, oracles, oracleQueries, oracleEarnings,
  datasets, datasetQueries, datasetEarnings, swaps
} from "@shared/schema";
import { db } from "./db";
import { eq, desc, and, or } from "drizzle-orm";
import session from "express-session";
import connectPg from "connect-pg-simple";
import { pool } from "./db";

const PostgresSessionStore = connectPg(session);

export interface IStorage {
  // Users
  getUser(id: number): Promise<User | undefined>;
  getUserByUsername(username: string): Promise<User | undefined>;
  createUser(user: InsertUser): Promise<User>;
  updateLastLogin(id: number): Promise<void>;
  
  // Wallets
  createWallet(wallet: InsertWallet): Promise<Wallet>;
  getWallet(walletId: string): Promise<Wallet | undefined>;
  getUserWallets(userId: number): Promise<Wallet[]>;
  deleteWallet(walletId: string): Promise<void>;
  updateWalletCompressedMint(walletId: string, compressedMint: string): Promise<void>;
  
  // Wallet Balances
  createWalletBalance(balance: InsertWalletBalance): Promise<WalletBalance>;
  getLatestBalance(walletId: string): Promise<WalletBalance | undefined>;
  getBalanceHistory(walletId: string, limit?: number): Promise<WalletBalance[]>;
  
  // Transfers
  createTransfer(transfer: InsertTransfer): Promise<Transfer>;
  getTransfer(id: number): Promise<Transfer | undefined>;
  getUserTransfers(userId: number): Promise<Transfer[]>;
  updateTransferStatus(id: number, status: string, txHash?: string): Promise<void>;
  
  // Transfer Proofs
  createTransferProof(proof: InsertTransferProof): Promise<TransferProof>;
  
  // ZK Proofs
  createZkProof(proof: InsertZkProof): Promise<ZkProof>;
  getZkProof(proofHash: string): Promise<ZkProof | undefined>;
  getUserZkProofs(userId: number): Promise<ZkProof[]>;
  updateZkProofStatus(proofHash: string, status: string, verifiedAt?: Date): Promise<void>;
  
  // Cross Chain Proofs
  createCrossChainProof(proof: InsertCrossChainProof): Promise<CrossChainProof>;
  
  // Oracles
  createOracle(oracle: InsertOracle): Promise<Oracle>;
  getOracle(oracleId: string): Promise<Oracle | undefined>;
  getAllOracles(): Promise<Oracle[]>;
  getUserOracles(userId: number): Promise<Oracle[]>;
  updateOracleStats(oracleId: string, totalQueries: number, avgResponseTime: number): Promise<void>;
  
  // Oracle Queries
  createOracleQuery(query: InsertOracleQuery): Promise<OracleQuery>;
  getOracleQuery(queryId: string): Promise<OracleQuery | undefined>;
  getUserOracleQueries(userId: number): Promise<OracleQuery[]>;
  updateOracleQueryStatus(queryId: string, status: string, encryptedOutput?: string, outputHash?: string): Promise<void>;
  
  // Oracle Earnings
  updateOracleEarnings(providerUserId: number, oracleId: string, amount: string): Promise<void>;
  
  // Datasets
  createDataset(dataset: InsertDataset): Promise<Dataset>;
  getDataset(datasetId: string): Promise<Dataset | undefined>;
  getAllDatasets(): Promise<Dataset[]>;
  getUserDatasets(userId: number): Promise<Dataset[]>;
  
  // Dataset Queries
  createDatasetQuery(query: InsertDatasetQuery): Promise<DatasetQuery>;
  getUserDatasetQueries(userId: number): Promise<DatasetQuery[]>;
  updateDatasetQueryStatus(queryId: string, status: string, encryptedResult?: string): Promise<void>;
  
  // Dataset Earnings
  updateDatasetEarnings(ownerUserId: number, datasetId: string, amount: string): Promise<void>;
  
  // Swaps
  createSwap(swap: InsertSwap): Promise<Swap>;
  getUserSwaps(userId: number): Promise<Swap[]>;
  updateSwapStatus(id: number, status: string, txHash?: string): Promise<void>;
  
  sessionStore: session.Store;
}

export class DatabaseStorage implements IStorage {
  sessionStore: session.Store;

  constructor() {
    this.sessionStore = new PostgresSessionStore({ 
      pool, 
      createTableIfMissing: true 
    });
  }

  // ============================================================================
  // USERS
  // ============================================================================

  async getUser(id: number): Promise<User | undefined> {
    const [user] = await db.select().from(users).where(eq(users.id, id));
    return user || undefined;
  }

  async getUserByUsername(username: string): Promise<User | undefined> {
    const [user] = await db.select().from(users).where(eq(users.username, username));
    return user || undefined;
  }

  async createUser(insertUser: InsertUser): Promise<User> {
    const [user] = await db
      .insert(users)
      .values(insertUser)
      .returning();
    return user;
  }

  async updateLastLogin(id: number): Promise<void> {
    await db
      .update(users)
      .set({ lastLogin: new Date() })
      .where(eq(users.id, id));
  }

  // ============================================================================
  // WALLETS
  // ============================================================================

  async createWallet(wallet: InsertWallet): Promise<Wallet> {
    const [newWallet] = await db
      .insert(wallets)
      .values(wallet)
      .returning();
    return newWallet;
  }

  async getWallet(walletId: string): Promise<Wallet | undefined> {
    const [wallet] = await db
      .select()
      .from(wallets)
      .where(eq(wallets.walletId, walletId));
    return wallet || undefined;
  }

  async getUserWallets(userId: number): Promise<Wallet[]> {
    return await db
      .select()
      .from(wallets)
      .where(eq(wallets.userId, userId))
      .orderBy(desc(wallets.createdAt));
  }

  async deleteWallet(walletId: string): Promise<void> {
    await db
      .delete(wallets)
      .where(eq(wallets.walletId, walletId));
  }

  async updateWalletCompressedMint(walletId: string, compressedMint: string): Promise<void> {
    await db
      .update(wallets)
      .set({ compressedMint })
      .where(eq(wallets.walletId, walletId));
  }

  // ============================================================================
  // WALLET BALANCES
  // ============================================================================

  async createWalletBalance(balance: InsertWalletBalance): Promise<WalletBalance> {
    const [newBalance] = await db
      .insert(walletBalances)
      .values(balance)
      .returning();
    return newBalance;
  }

  async getLatestBalance(walletId: string): Promise<WalletBalance | undefined> {
    const [balance] = await db
      .select()
      .from(walletBalances)
      .where(eq(walletBalances.walletId, walletId))
      .orderBy(desc(walletBalances.timestamp))
      .limit(1);
    return balance || undefined;
  }

  async getBalanceHistory(walletId: string, limit: number = 30): Promise<WalletBalance[]> {
    return await db
      .select()
      .from(walletBalances)
      .where(eq(walletBalances.walletId, walletId))
      .orderBy(desc(walletBalances.timestamp))
      .limit(limit);
  }

  // ============================================================================
  // TRANSFERS
  // ============================================================================

  async createTransfer(transfer: InsertTransfer): Promise<Transfer> {
    const [newTransfer] = await db
      .insert(transfers)
      .values(transfer)
      .returning();
    return newTransfer;
  }

  async getTransfer(id: number): Promise<Transfer | undefined> {
    const [transfer] = await db
      .select()
      .from(transfers)
      .where(eq(transfers.id, id));
    return transfer || undefined;
  }

  async getUserTransfers(userId: number): Promise<Transfer[]> {
    return await db
      .select()
      .from(transfers)
      .where(eq(transfers.userId, userId))
      .orderBy(desc(transfers.createdAt));
  }

  async updateTransferStatus(id: number, status: string, txHash?: string): Promise<void> {
    const updateData: any = { status };
    if (txHash) {
      updateData.txHash = txHash;
    }
    await db
      .update(transfers)
      .set(updateData)
      .where(eq(transfers.id, id));
  }

  // ============================================================================
  // TRANSFER PROOFS
  // ============================================================================

  async createTransferProof(proof: InsertTransferProof): Promise<TransferProof> {
    const [newProof] = await db
      .insert(transferProofs)
      .values(proof)
      .returning();
    return newProof;
  }

  // ============================================================================
  // ZK PROOFS
  // ============================================================================

  async createZkProof(proof: InsertZkProof): Promise<ZkProof> {
    const [newProof] = await db
      .insert(zkProofs)
      .values(proof)
      .returning();
    return newProof;
  }

  async getZkProof(proofHash: string): Promise<ZkProof | undefined> {
    const [proof] = await db
      .select()
      .from(zkProofs)
      .where(eq(zkProofs.proofHash, proofHash));
    return proof || undefined;
  }

  async getUserZkProofs(userId: number): Promise<ZkProof[]> {
    return await db
      .select()
      .from(zkProofs)
      .where(eq(zkProofs.userId, userId))
      .orderBy(desc(zkProofs.createdAt));
  }

  async updateZkProofStatus(proofHash: string, status: string, verifiedAt?: Date): Promise<void> {
    const updateData: any = { status };
    if (verifiedAt) {
      updateData.verifiedAt = verifiedAt;
    }
    await db
      .update(zkProofs)
      .set(updateData)
      .where(eq(zkProofs.proofHash, proofHash));
  }

  // ============================================================================
  // CROSS CHAIN PROOFS
  // ============================================================================

  async createCrossChainProof(proof: InsertCrossChainProof): Promise<CrossChainProof> {
    const [newProof] = await db
      .insert(crossChainProofs)
      .values(proof)
      .returning();
    return newProof;
  }

  // ============================================================================
  // ORACLES
  // ============================================================================

  async createOracle(oracle: InsertOracle): Promise<Oracle> {
    const [newOracle] = await db
      .insert(oracles)
      .values(oracle)
      .returning();
    return newOracle;
  }

  async getOracle(oracleId: string): Promise<Oracle | undefined> {
    const [oracle] = await db
      .select()
      .from(oracles)
      .where(eq(oracles.oracleId, oracleId));
    return oracle || undefined;
  }

  async getAllOracles(): Promise<Oracle[]> {
    return await db
      .select()
      .from(oracles)
      .where(eq(oracles.isActive, true))
      .orderBy(desc(oracles.rating));
  }

  async getUserOracles(userId: number): Promise<Oracle[]> {
    return await db
      .select()
      .from(oracles)
      .where(eq(oracles.providerUserId, userId))
      .orderBy(desc(oracles.createdAt));
  }

  async updateOracleStats(oracleId: string, totalQueries: number, avgResponseTime: number): Promise<void> {
    await db
      .update(oracles)
      .set({ totalQueries, avgResponseTime })
      .where(eq(oracles.oracleId, oracleId));
  }

  // ============================================================================
  // ORACLE QUERIES
  // ============================================================================

  async createOracleQuery(query: InsertOracleQuery): Promise<OracleQuery> {
    const [newQuery] = await db
      .insert(oracleQueries)
      .values(query)
      .returning();
    return newQuery;
  }

  async getOracleQuery(queryId: string): Promise<OracleQuery | undefined> {
    const [query] = await db
      .select()
      .from(oracleQueries)
      .where(eq(oracleQueries.queryId, queryId));
    return query || undefined;
  }

  async getUserOracleQueries(userId: number): Promise<OracleQuery[]> {
    return await db
      .select()
      .from(oracleQueries)
      .where(eq(oracleQueries.userId, userId))
      .orderBy(desc(oracleQueries.submittedAt));
  }

  async updateOracleQueryStatus(queryId: string, status: string, encryptedOutput?: string, outputHash?: string): Promise<void> {
    const updateData: any = { status };
    if (encryptedOutput) {
      updateData.encryptedOutput = encryptedOutput;
    }
    if (outputHash) {
      updateData.outputHash = outputHash;
    }
    if (status === 'completed') {
      updateData.completedAt = new Date();
    }
    await db
      .update(oracleQueries)
      .set(updateData)
      .where(eq(oracleQueries.queryId, queryId));
  }

  // ============================================================================
  // ORACLE EARNINGS
  // ============================================================================

  async updateOracleEarnings(providerUserId: number, oracleId: string, amount: string): Promise<void> {
    const [existing] = await db
      .select()
      .from(oracleEarnings)
      .where(and(
        eq(oracleEarnings.providerUserId, providerUserId),
        eq(oracleEarnings.oracleId, oracleId)
      ));

    if (existing) {
      await db
        .update(oracleEarnings)
        .set({
          totalQueries: (existing.totalQueries || 0) + 1,
          totalEarned: String(Number(existing.totalEarned || 0) + Number(amount)),
          lastQueryAt: new Date(),
          updatedAt: new Date(),
        })
        .where(and(
          eq(oracleEarnings.providerUserId, providerUserId),
          eq(oracleEarnings.oracleId, oracleId)
        ));
    } else {
      await db
        .insert(oracleEarnings)
        .values({
          providerUserId,
          oracleId,
          totalQueries: 1,
          totalEarned: amount,
          lastQueryAt: new Date(),
        });
    }
  }

  // ============================================================================
  // DATASETS
  // ============================================================================

  async createDataset(dataset: InsertDataset): Promise<Dataset> {
    const [newDataset] = await db
      .insert(datasets)
      .values(dataset)
      .returning();
    return newDataset;
  }

  async getDataset(datasetId: string): Promise<Dataset | undefined> {
    const [dataset] = await db
      .select()
      .from(datasets)
      .where(eq(datasets.datasetId, datasetId));
    return dataset || undefined;
  }

  async getAllDatasets(): Promise<Dataset[]> {
    return await db
      .select()
      .from(datasets)
      .where(eq(datasets.isActive, true))
      .orderBy(desc(datasets.qualityScore));
  }

  async getUserDatasets(userId: number): Promise<Dataset[]> {
    return await db
      .select()
      .from(datasets)
      .where(eq(datasets.ownerUserId, userId))
      .orderBy(desc(datasets.createdAt));
  }

  // ============================================================================
  // DATASET QUERIES
  // ============================================================================

  async createDatasetQuery(query: InsertDatasetQuery): Promise<DatasetQuery> {
    const [newQuery] = await db
      .insert(datasetQueries)
      .values(query)
      .returning();
    return newQuery;
  }

  async getUserDatasetQueries(userId: number): Promise<DatasetQuery[]> {
    return await db
      .select()
      .from(datasetQueries)
      .where(eq(datasetQueries.userId, userId))
      .orderBy(desc(datasetQueries.queriedAt));
  }

  async updateDatasetQueryStatus(queryId: string, status: string, encryptedResult?: string): Promise<void> {
    const updateData: any = { status };
    if (encryptedResult) {
      updateData.encryptedResult = encryptedResult;
    }
    if (status === 'completed') {
      updateData.completedAt = new Date();
    }
    await db
      .update(datasetQueries)
      .set(updateData)
      .where(eq(datasetQueries.queryId, queryId));
  }

  // ============================================================================
  // DATASET EARNINGS
  // ============================================================================

  async updateDatasetEarnings(ownerUserId: number, datasetId: string, amount: string): Promise<void> {
    const [existing] = await db
      .select()
      .from(datasetEarnings)
      .where(and(
        eq(datasetEarnings.ownerUserId, ownerUserId),
        eq(datasetEarnings.datasetId, datasetId)
      ));

    if (existing) {
      await db
        .update(datasetEarnings)
        .set({
          totalQueries: (existing.totalQueries || 0) + 1,
          totalEarned: String(Number(existing.totalEarned || 0) + Number(amount)),
          updatedAt: new Date(),
        })
        .where(and(
          eq(datasetEarnings.ownerUserId, ownerUserId),
          eq(datasetEarnings.datasetId, datasetId)
        ));
    } else {
      await db
        .insert(datasetEarnings)
        .values({
          ownerUserId,
          datasetId,
          totalQueries: 1,
          totalEarned: amount,
        });
    }
  }

  // ============================================================================
  // SWAPS
  // ============================================================================

  async createSwap(swap: InsertSwap): Promise<Swap> {
    const [newSwap] = await db
      .insert(swaps)
      .values(swap)
      .returning();
    return newSwap;
  }

  async getUserSwaps(userId: number): Promise<Swap[]> {
    return await db
      .select()
      .from(swaps)
      .where(eq(swaps.userId, userId))
      .orderBy(desc(swaps.createdAt));
  }

  async updateSwapStatus(id: number, status: string, txHash?: string): Promise<void> {
    const updateData: any = { status };
    if (txHash) {
      updateData.txHash = txHash;
    }
    await db
      .update(swaps)
      .set(updateData)
      .where(eq(swaps.id, id));
  }
}

export const storage = new DatabaseStorage();
