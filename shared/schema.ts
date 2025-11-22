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

// Swaps
export const insertSwapSchema = createInsertSchema(swaps).omit({
  id: true,
  createdAt: true,
});

export const selectSwapSchema = createSelectSchema(swaps);

export type InsertSwap = z.infer<typeof insertSwapSchema>;
export type Swap = typeof swaps.$inferSelect;
