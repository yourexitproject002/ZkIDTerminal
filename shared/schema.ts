import { sql } from "drizzle-orm";
import { pgTable, serial, text, varchar, timestamp, integer, numeric, boolean, jsonb, index } from "drizzle-orm/pg-core";
import { relations } from "drizzle-orm";
import { createInsertSchema, createSelectSchema } from "drizzle-zod";
import { z } from "zod";

// ============================================================================
// USERS & AUTHENTICATION
// ============================================================================

export const users = pgTable("users", {
  id: serial("id").primaryKey(),
  zkId: text("zk_id").notNull().unique(),
  username: text("username").notNull().unique(),
  passwordHash: text("password_hash").notNull(),
  encryptedKeypair: text("encrypted_keypair").notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  lastLogin: timestamp("last_login"),
}, (table) => ({
  zkIdIdx: index("idx_users_zk_id").on(table.zkId),
}));

export const usersRelations = relations(users, ({ many }) => ({
  wallets: many(wallets),
  transfers: many(transfers),
  zkProofs: many(zkProofs),
  oracles: many(oracles),
  datasets: many(datasets),
  oracleQueries: many(oracleQueries),
  datasetQueries: many(datasetQueries),
  swaps: many(swaps),
}));

// ============================================================================
// WALLETS
// ============================================================================

export const wallets = pgTable("wallets", {
  id: serial("id").primaryKey(),
  userId: integer("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  walletId: text("wallet_id").notNull().unique(),
  chain: text("chain").notNull(), // 'SOL', 'ZEC', 'STRK'
  encryptedSeed: text("encrypted_seed").notNull(),
  encryptedPrivateKey: text("encrypted_private_key").notNull(),
  publicKey: text("public_key").notNull(),
  address: text("address").notNull(),
  accountType: text("account_type"), // for STRK: 'openzeppelin'/'argentx'
  derivationPath: text("derivation_path").notNull(),
  compressedMint: text("compressed_mint"), // Light Protocol compressed token mint for ZK-COMPRESSED transfers
  createdAt: timestamp("created_at").defaultNow().notNull(),
}, (table) => ({
  userIdIdx: index("idx_wallets_user_id").on(table.userId),
  walletIdIdx: index("idx_wallets_wallet_id").on(table.walletId),
}));

export const walletsRelations = relations(wallets, ({ one, many }) => ({
  user: one(users, {
    fields: [wallets.userId],
    references: [users.id],
  }),
  balances: many(walletBalances),
  transfers: many(transfers),
  swaps: many(swaps),
}));

export const walletBalances = pgTable("wallet_balances", {
  id: serial("id").primaryKey(),
  walletId: text("wallet_id").notNull().references(() => wallets.walletId, { onDelete: "cascade" }),
  balance: numeric("balance", { precision: 20, scale: 10 }).notNull(),
  usdValue: numeric("usd_value", { precision: 20, scale: 2 }),
  timestamp: timestamp("timestamp").defaultNow().notNull(),
}, (table) => ({
  walletIdIdx: index("idx_wallet_balances_wallet_id").on(table.walletId),
}));

export const walletBalancesRelations = relations(walletBalances, ({ one }) => ({
  wallet: one(wallets, {
    fields: [walletBalances.walletId],
    references: [wallets.walletId],
  }),
}));

// ============================================================================
// TRANSFERS
// ============================================================================

export const transfers = pgTable("transfers", {
  id: serial("id").primaryKey(),
  userId: integer("user_id").notNull().references(() => users.id),
  walletId: text("wallet_id").notNull().references(() => wallets.walletId),
  mode: text("mode").notNull(), // 'STANDARD', 'ZK-COMPRESSED', 'CONFIDENTIAL'
  chain: text("chain").notNull(),
  fromAddress: text("from_address").notNull(),
  toAddress: text("to_address").notNull(),
  amount: numeric("amount", { precision: 20, scale: 10 }),
  encryptedAmount: text("encrypted_amount"),
  txHash: text("tx_hash").unique(),
  status: text("status").notNull(), // 'pending', 'confirmed', 'failed'
  gasUsed: numeric("gas_used", { precision: 20, scale: 10 }),
  memo: text("memo"),
  encryptedMemo: text("encrypted_memo"),
  proofHash: text("proof_hash"),
  nonce: text("nonce"),
  timestamp: timestamp("timestamp"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
}, (table) => ({
  userIdIdx: index("idx_transfers_user_id").on(table.userId),
  txHashIdx: index("idx_transfers_tx_hash").on(table.txHash),
}));

export const transfersRelations = relations(transfers, ({ one, many }) => ({
  user: one(users, {
    fields: [transfers.userId],
    references: [users.id],
  }),
  wallet: one(wallets, {
    fields: [transfers.walletId],
    references: [wallets.walletId],
  }),
  proofs: many(transferProofs),
}));

export const transferProofs = pgTable("transfer_proofs", {
  id: serial("id").primaryKey(),
  transferId: integer("transfer_id").notNull().references(() => transfers.id, { onDelete: "cascade" }),
  proofType: text("proof_type").notNull(), // 'ed25519', 'groth16'
  proofData: jsonb("proof_data").notNull(),
  verified: boolean("verified").default(false),
  verifiedAt: timestamp("verified_at"),
});

export const transferProofsRelations = relations(transferProofs, ({ one }) => ({
  transfer: one(transfers, {
    fields: [transferProofs.transferId],
    references: [transfers.id],
  }),
}));

// ============================================================================
// ZK PROOFS
// ============================================================================

export const zkProofs = pgTable("zk_proofs", {
  id: serial("id").primaryKey(),
  userId: integer("user_id").notNull().references(() => users.id),
  proofHash: text("proof_hash").notNull().unique(),
  proofType: text("proof_type").notNull(), // 'identity_ownership', 'transaction', 'cross_chain'
  chain: text("chain").notNull(),
  status: text("status").notNull(), // 'pending', 'confirmed', 'verified', 'failed'
  circuitMetadata: jsonb("circuit_metadata"),
  publicInputs: jsonb("public_inputs"),
  proofPoints: jsonb("proof_points"),
  txHash: text("tx_hash"),
  expiresAt: timestamp("expires_at"),
  verifiedAt: timestamp("verified_at"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
}, (table) => ({
  userIdIdx: index("idx_zk_proofs_user_id").on(table.userId),
  proofHashIdx: index("idx_zk_proofs_hash").on(table.proofHash),
}));

export const zkProofsRelations = relations(zkProofs, ({ one, many }) => ({
  user: one(users, {
    fields: [zkProofs.userId],
    references: [users.id],
  }),
  crossChainProofs: many(crossChainProofs),
}));

export const crossChainProofs = pgTable("cross_chain_proofs", {
  id: serial("id").primaryKey(),
  proofId: integer("proof_id").notNull().references(() => zkProofs.id, { onDelete: "cascade" }),
  sourceChain: text("source_chain").notNull(),
  targetChain: text("target_chain").notNull(),
  status: text("status").notNull(),
  verificationTxHash: text("verification_tx_hash"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const crossChainProofsRelations = relations(crossChainProofs, ({ one }) => ({
  proof: one(zkProofs, {
    fields: [crossChainProofs.proofId],
    references: [zkProofs.id],
  }),
}));

// ============================================================================
// ORACLES
// ============================================================================

export const oracles = pgTable("oracles", {
  id: serial("id").primaryKey(),
  oracleId: text("oracle_id").notNull().unique(),
  providerUserId: integer("provider_user_id").notNull().references(() => users.id),
  name: text("name").notNull(),
  description: text("description"),
  modelType: text("model_type").notNull(), // 'price_prediction', 'sentiment_analysis', 'risk_scoring'
  endpoint: text("endpoint").notNull(),
  pricePerQuery: numeric("price_per_query", { precision: 10, scale: 6 }).notNull(),
  chain: text("chain").notNull(),
  totalQueries: integer("total_queries").default(0),
  avgResponseTime: integer("avg_response_time"),
  rating: numeric("rating", { precision: 3, scale: 2 }).default("0"),
  isActive: boolean("is_active").default(true),
  createdAt: timestamp("created_at").defaultNow().notNull(),
}, (table) => ({
  providerIdx: index("idx_oracles_provider").on(table.providerUserId),
  oracleIdIdx: index("idx_oracles_oracle_id").on(table.oracleId),
}));

export const oraclesRelations = relations(oracles, ({ one, many }) => ({
  provider: one(users, {
    fields: [oracles.providerUserId],
    references: [users.id],
  }),
  queries: many(oracleQueries),
  earnings: many(oracleEarnings),
}));

export const oracleQueries = pgTable("oracle_queries", {
  id: serial("id").primaryKey(),
  queryId: text("query_id").notNull().unique(),
  userId: integer("user_id").notNull().references(() => users.id),
  oracleId: text("oracle_id").notNull().references(() => oracles.oracleId),
  encryptedInput: text("encrypted_input").notNull(),
  encryptedOutput: text("encrypted_output"),
  inputHash: text("input_hash").notNull(),
  outputHash: text("output_hash"),
  amountPaid: numeric("amount_paid", { precision: 10, scale: 6 }).notNull(),
  status: text("status").notNull(), // 'submitted', 'processing', 'completed', 'failed'
  txHash: text("tx_hash"),
  proofOfComputation: text("proof_of_computation"),
  submittedAt: timestamp("submitted_at").defaultNow().notNull(),
  completedAt: timestamp("completed_at"),
}, (table) => ({
  userIdIdx: index("idx_oracle_queries_user").on(table.userId),
  queryIdIdx: index("idx_oracle_queries_query_id").on(table.queryId),
}));

export const oracleQueriesRelations = relations(oracleQueries, ({ one }) => ({
  user: one(users, {
    fields: [oracleQueries.userId],
    references: [users.id],
  }),
  oracle: one(oracles, {
    fields: [oracleQueries.oracleId],
    references: [oracles.oracleId],
  }),
}));

export const oracleEarnings = pgTable("oracle_earnings", {
  id: serial("id").primaryKey(),
  providerUserId: integer("provider_user_id").notNull().references(() => users.id),
  oracleId: text("oracle_id").notNull().references(() => oracles.oracleId),
  totalQueries: integer("total_queries").default(0),
  totalEarned: numeric("total_earned", { precision: 20, scale: 6 }).default("0"),
  lastQueryAt: timestamp("last_query_at"),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

export const oracleEarningsRelations = relations(oracleEarnings, ({ one }) => ({
  provider: one(users, {
    fields: [oracleEarnings.providerUserId],
    references: [users.id],
  }),
  oracle: one(oracles, {
    fields: [oracleEarnings.oracleId],
    references: [oracles.oracleId],
  }),
}));

// ============================================================================
// DATASETS
// ============================================================================

export const datasets = pgTable("datasets", {
  id: serial("id").primaryKey(),
  datasetId: text("dataset_id").notNull().unique(),
  ownerUserId: integer("owner_user_id").notNull().references(() => users.id),
  name: text("name").notNull(),
  description: text("description"),
  category: text("category").notNull(),
  recordCount: integer("record_count").notNull(),
  encryptedData: text("encrypted_data").notNull(),
  schema: jsonb("schema").notNull(),
  sampleData: jsonb("sample_data"),
  pricePerQuery: numeric("price_per_query", { precision: 10, scale: 6 }).notNull(),
  totalQueriesSold: integer("total_queries_sold").default(0),
  qualityScore: numeric("quality_score", { precision: 3, scale: 2 }).default("0"),
  qualityProofHash: text("quality_proof_hash"),
  isActive: boolean("is_active").default(true),
  createdAt: timestamp("created_at").defaultNow().notNull(),
}, (table) => ({
  ownerIdx: index("idx_datasets_owner").on(table.ownerUserId),
  datasetIdIdx: index("idx_datasets_dataset_id").on(table.datasetId),
}));

export const datasetsRelations = relations(datasets, ({ one, many }) => ({
  owner: one(users, {
    fields: [datasets.ownerUserId],
    references: [users.id],
  }),
  queries: many(datasetQueries),
  earnings: many(datasetEarnings),
}));

export const datasetQueries = pgTable("dataset_queries", {
  id: serial("id").primaryKey(),
  queryId: text("query_id").notNull().unique(),
  userId: integer("user_id").notNull().references(() => users.id),
  datasetId: text("dataset_id").notNull().references(() => datasets.datasetId),
  encryptedQuery: text("encrypted_query").notNull(),
  encryptedResult: text("encrypted_result"),
  amountPaid: numeric("amount_paid", { precision: 10, scale: 6 }).notNull(),
  txHash: text("tx_hash"),
  status: text("status").notNull(),
  queriedAt: timestamp("queried_at").defaultNow().notNull(),
  completedAt: timestamp("completed_at"),
}, (table) => ({
  userIdIdx: index("idx_dataset_queries_user").on(table.userId),
}));

export const datasetQueriesRelations = relations(datasetQueries, ({ one }) => ({
  user: one(users, {
    fields: [datasetQueries.userId],
    references: [users.id],
  }),
  dataset: one(datasets, {
    fields: [datasetQueries.datasetId],
    references: [datasets.datasetId],
  }),
}));

export const datasetEarnings = pgTable("dataset_earnings", {
  id: serial("id").primaryKey(),
  ownerUserId: integer("owner_user_id").notNull().references(() => users.id),
  datasetId: text("dataset_id").notNull().references(() => datasets.datasetId),
  totalQueries: integer("total_queries").default(0),
  totalEarned: numeric("total_earned", { precision: 20, scale: 6 }).default("0"),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

export const datasetEarningsRelations = relations(datasetEarnings, ({ one }) => ({
  owner: one(users, {
    fields: [datasetEarnings.ownerUserId],
    references: [users.id],
  }),
  dataset: one(datasets, {
    fields: [datasetEarnings.datasetId],
    references: [datasets.datasetId],
  }),
}));

// ============================================================================
// SWAPS (DEX)
// ============================================================================

export const swaps = pgTable("swaps", {
  id: serial("id").primaryKey(),
  userId: integer("user_id").notNull().references(() => users.id),
  walletId: text("wallet_id").notNull().references(() => wallets.walletId),
  fromToken: text("from_token").notNull(),
  toToken: text("to_token").notNull(),
  fromAmount: numeric("from_amount", { precision: 20, scale: 10 }),
  toAmount: numeric("to_amount", { precision: 20, scale: 10 }),
  encryptedFromAmount: text("encrypted_from_amount"),
  encryptedToAmount: text("encrypted_to_amount"),
  isPrivate: boolean("is_private").default(false),
  priceImpact: numeric("price_impact", { precision: 5, scale: 2 }),
  slippage: numeric("slippage", { precision: 5, scale: 2 }),
  route: jsonb("route"),
  txHash: text("tx_hash"),
  status: text("status").notNull(),
  proofHash: text("proof_hash"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
}, (table) => ({
  userIdIdx: index("idx_swaps_user_id").on(table.userId),
}));

export const swapsRelations = relations(swaps, ({ one }) => ({
  user: one(users, {
    fields: [swaps.userId],
    references: [users.id],
  }),
  wallet: one(wallets, {
    fields: [swaps.walletId],
    references: [wallets.walletId],
  }),
}));

// ============================================================================
// ZOD SCHEMAS
// ============================================================================

// Users
export const insertUserSchema = createInsertSchema(users).omit({
  id: true,
  createdAt: true,
  lastLogin: true,
});

export const selectUserSchema = createSelectSchema(users);

export type InsertUser = z.infer<typeof insertUserSchema>;
export type User = typeof users.$inferSelect;

// Wallets
export const insertWalletSchema = createInsertSchema(wallets).omit({
  id: true,
  createdAt: true,
}).extend({
  compressedMint: z.string().optional().nullable(),
});

export const selectWalletSchema = createSelectSchema(wallets);

export type InsertWallet = z.infer<typeof insertWalletSchema>;
export type Wallet = typeof wallets.$inferSelect;

// Wallet Balances
export const insertWalletBalanceSchema = createInsertSchema(walletBalances).omit({
  id: true,
  timestamp: true,
});

export type InsertWalletBalance = z.infer<typeof insertWalletBalanceSchema>;
export type WalletBalance = typeof walletBalances.$inferSelect;

// Transfers
export const insertTransferSchema = createInsertSchema(transfers).omit({
  id: true,
  createdAt: true,
});

export const selectTransferSchema = createSelectSchema(transfers);

export type InsertTransfer = z.infer<typeof insertTransferSchema>;
export type Transfer = typeof transfers.$inferSelect;

// Transfer Proofs
export const insertTransferProofSchema = createInsertSchema(transferProofs).omit({
  id: true,
  verifiedAt: true,
});

export type InsertTransferProof = z.infer<typeof insertTransferProofSchema>;
export type TransferProof = typeof transferProofs.$inferSelect;

// ZK Proofs
export const insertZkProofSchema = createInsertSchema(zkProofs).omit({
  id: true,
  createdAt: true,
  verifiedAt: true,
});

export const selectZkProofSchema = createSelectSchema(zkProofs);

export type InsertZkProof = z.infer<typeof insertZkProofSchema>;
export type ZkProof = typeof zkProofs.$inferSelect;

// Cross Chain Proofs
export const insertCrossChainProofSchema = createInsertSchema(crossChainProofs).omit({
  id: true,
  createdAt: true,
});

export type InsertCrossChainProof = z.infer<typeof insertCrossChainProofSchema>;
export type CrossChainProof = typeof crossChainProofs.$inferSelect;

// Oracles
export const insertOracleSchema = createInsertSchema(oracles).omit({
  id: true,
  createdAt: true,
  totalQueries: true,
  rating: true,
});

export const selectOracleSchema = createSelectSchema(oracles);

export type InsertOracle = z.infer<typeof insertOracleSchema>;
export type Oracle = typeof oracles.$inferSelect;

// Oracle Queries
export const insertOracleQuerySchema = createInsertSchema(oracleQueries).omit({
  id: true,
  submittedAt: true,
  completedAt: true,
});

export const selectOracleQuerySchema = createSelectSchema(oracleQueries);

export type InsertOracleQuery = z.infer<typeof insertOracleQuerySchema>;
export type OracleQuery = typeof oracleQueries.$inferSelect;

// Oracle Earnings
export const insertOracleEarningSchema = createInsertSchema(oracleEarnings).omit({
  id: true,
  updatedAt: true,
});

export type InsertOracleEarning = z.infer<typeof insertOracleEarningSchema>;
export type OracleEarning = typeof oracleEarnings.$inferSelect;

// Datasets
export const insertDatasetSchema = createInsertSchema(datasets).omit({
  id: true,
  createdAt: true,
  totalQueriesSold: true,
  qualityScore: true,
});

export const selectDatasetSchema = createSelectSchema(datasets);

export type InsertDataset = z.infer<typeof insertDatasetSchema>;
export type Dataset = typeof datasets.$inferSelect;

// Dataset Queries
export const insertDatasetQuerySchema = createInsertSchema(datasetQueries).omit({
  id: true,
  queriedAt: true,
  completedAt: true,
});

export const selectDatasetQuerySchema = createSelectSchema(datasetQueries);

export type InsertDatasetQuery = z.infer<typeof insertDatasetQuerySchema>;
export type DatasetQuery = typeof datasetQueries.$inferSelect;

// Dataset Earnings
export const insertDatasetEarningSchema = createInsertSchema(datasetEarnings).omit({
  id: true,
  updatedAt: true,
});

export type InsertDatasetEarning = z.infer<typeof insertDatasetEarningSchema>;
export type DatasetEarning = typeof datasetEarnings.$inferSelect;

// Swaps
export const insertSwapSchema = createInsertSchema(swaps).omit({
  id: true,
  createdAt: true,
});

export const selectSwapSchema = createSelectSchema(swaps);

export type InsertSwap = z.infer<typeof insertSwapSchema>;
export type Swap = typeof swaps.$inferSelect;
