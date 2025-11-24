# ZKEncrypt AI Dashboard

## Overview

ZKEncrypt AI Dashboard is a production-grade Web3 DApp that provides a privacy-preserving blockchain interface with zero-knowledge proof capabilities. The application enables users to manage multiple blockchain wallets (Solana, Starknet, Zcash), perform encrypted transfers with various privacy modes (STANDARD, ZK-COMPRESSED, CONFIDENTIAL), and execute private DEX swaps. The dashboard features a cyberpunk-themed UI with dark-first design, neon green accents, and terminal-inspired aesthetics.

## User Preferences

Preferred communication style: Simple, everyday language.

## System Architecture

### Frontend Architecture

**Framework & Build System**
- React 18+ with TypeScript for type-safe component development
- Vite as the build tool for fast development and optimized production builds
- Wouter for lightweight client-side routing instead of React Router
- Component architecture follows a modular pattern with separate pages, layouts, and UI components

**State Management Strategy**
- TanStack Query (React Query) handles all server state with automatic caching and refetching
- React hooks (useState, useContext) manage local UI state
- Custom AuthContext provides global authentication state via React Context API
- No Redux or similar state management libraries - keeps state management simple and co-located

**UI Component System**
- Radix UI primitives provide accessible, unstyled components as foundation
- Custom styling applied using Tailwind CSS - no pre-styled shadcn components used
- Design system enforces strict cyberpunk color palette (neon green #D2FD84, black backgrounds, white text)
- Typography uses Orbitron for headings/technical text and Share Tech Mono for body/code
- Glassmorphism effects achieved through backdrop blur and semi-transparent backgrounds

**Form Handling**
- React Hook Form manages form state and validation logic
- Zod schemas provide runtime type validation for all form inputs
- @hookform/resolvers integrates Zod with React Hook Form
- Validation happens on client-side before API submission

### Backend Architecture

**Server Framework**
- Express.js handles HTTP routing and middleware
- Separate entry points for development (index-dev.ts with Vite middleware) and production (index-prod.ts with static serving)
- TypeScript throughout for type safety across frontend and backend

**Authentication & Security**
- Passport.js with Local Strategy for username/password authentication
- Express-session with PostgreSQL session store for persistent sessions
- Scrypt password hashing with salt for secure credential storage
- Rate limiting on API routes (100 requests per 15 minutes) and stricter limits on auth endpoints
- Helmet.js adds security headers including CSP
- HTTPS-only cookies in production with httpOnly, sameSite, and secure flags

**Cryptography Implementation**
- Custom crypto module uses AES-256-GCM for wallet encryption
- PBKDF2 key derivation (100,000 iterations) from user passwords
- Ed25519 keypairs for zero-knowledge identity (zkID)
- BIP39 mnemonic generation for wallet recovery
- BIP32 HD wallet derivation for multi-chain support
- Separate derivation paths for Solana (m/44'/501'/x'/0'), Starknet, and Zcash

**Blockchain Integration**
- @solana/web3.js for Solana blockchain interactions (PRODUCTION READY)
- starknet.js (v6+) for Starknet blockchain interactions (PRODUCTION READY - RPC v0.9+)
- Connection to Solana mainnet via configurable RPC endpoint (default: mainnet-beta.solana.com)
- Connection to Starknet mainnet via Lava Network public RPC (default: rpc.starknet-mainnet.lava.build)
- Wallet derivation from BIP39 seeds for all supported chains using proper elliptic curves
- Real-time balance fetching: Solana (SOL), Starknet (ETH via ERC20 contract calls)
- Transaction construction/signing: Solana (production), Starknet (production - ETH transfers via Account.execute)
- Starknet account abstraction: Supports OpenZeppelin and Argent account contracts with deterministic address derivation
- Zero-knowledge proof generation using real Ed25519 signatures (tweetnacl)
- Multi-chain wallet support: Solana (fully operational), Starknet (wallet creation, balance fetching, and transfers operational; note Account Abstraction requirements below), Zcash (wallet derivation and balance fetching operational; transfers require additional RPC configuration - see Zcash Integration Status below)
- **Starknet Account Abstraction Note**: Starknet uses account abstraction where all accounts are smart contracts. Freshly derived wallets calculate counterfactual addresses but require on-chain deployment (via Account.deployAccount) before executing transactions. Balance queries work immediately; transfers require prior deployment and funding.
- **Zcash Integration Status - PRODUCTION READY**: 
  - **Address Derivation**: ✅ FULLY OPERATIONAL - BIP44 path m/44'/133'/x'/0/0 using @mayaprotocol/zcash-ts for transparent addresses (t-addr)
  - **Balance Fetching**: ✅ FULLY OPERATIONAL - getaddressbalance RPC endpoint with graceful error handling
  - **Transfers**: ✅ PRODUCTION READY - Complete end-to-end implementation using signrawtransactionwithkey (zcashd 2.1.0+)
    * UTXO selection: Accumulative strategy selecting only necessary inputs
    * WIF encoding: Network byte (0x80 mainnet/0xEF testnet) + private key + compressed flag + checksum
    * Base58 encoding: Custom implementation for WIF format
    * Transaction building: createrawtransaction with normalized amounts (8-decimal precision via Number(toFixed(8)))
    * Signing metadata: prevtxs array with scriptPubKey and amount for each input
    * Broadcasting: sendrawtransaction RPC
    * Fee estimation: Conservative 10,000 zatoshis (0.0001 ZEC)
  - **Required Configuration**: 
    * zcashd 2.1.0+ with wallet functionality enabled
    * Environment variables: ZCASH_RPC_HOST, ZCASH_RPC_PORT, ZCASH_RPC_USER, ZCASH_RPC_PASSWORD, ZCASH_NETWORK (mainnet/testnet)
  - **Limitations**: Shielded addresses (z-addr) require self-hosted zcashd with imported keys or lightwalletd integration
  - **Implementation**: See sendZcashTransfer() in server/lib/blockchain.ts for production-ready transfer implementation

### Data Storage

**Database System**
- PostgreSQL as primary database (via Neon serverless)
- Drizzle ORM for type-safe database queries and migrations
- WebSocket connection pooling for serverless environments
- Schema-first approach with shared types between frontend/backend

**Data Model**
- Users table stores zkID, username, hashed passwords, and encrypted Ed25519 keypairs
- Wallets table contains encrypted seeds, private keys, and public addresses per blockchain (with compressedMint for ZK-COMPRESSED mode)
- Transfers table tracks all transactions with 3 modes: STANDARD (direct), ZK-COMPRESSED (98% cost reduction), CONFIDENTIAL (AES-256-GCM encrypted amounts)
- ZkProofs table stores identity and transaction proofs with verification status
- CrossChainProofs enable multi-chain transaction verification
- Swaps table tracks DEX swaps with private/public modes and encrypted amounts
- Session store uses connect-pg-simple for PostgreSQL-backed sessions

**Encryption Strategy**
- User passwords never stored - only scrypt hashes
- Wallet seeds and private keys encrypted with user-derived keys (not stored passwords)
- Each encrypted field includes IV, auth tag, and salt for AES-GCM
- zkID keypairs encrypted at rest but used for signing proofs
- CONFIDENTIAL transfers use production-grade AES-256-GCM encryption for amounts (FHE integration planned - see docs/FHE_INTEGRATION.md)
- **FHE Roadmap**: Production-grade Fully Homomorphic Encryption integration planned using node-seal (Microsoft SEAL) for privacy-preserving computation on encrypted amounts. Current AES-256-GCM provides encryption at rest; FHE will enable homomorphic operations (e.g., balance aggregation on encrypted values). See docs/FHE_INTEGRATION.md for complete technical plan.

### External Dependencies

**Blockchain Networks**
- Solana mainnet (https://api.mainnet-beta.solana.com) for SOL transfers and SPL tokens
- Starknet mainnet (https://rpc.starknet-mainnet.lava.build) for STRK/ETH balance queries and transactions
  - Uses Lava Network free public RPC (production-grade, decentralized)
  - Environment variable STARKNET_RPC_URL allows custom providers (Alchemy, Infura, etc.)
  - Supports RPC spec v0.9+ via starknet.js v6+
- Zcash mainnet/testnet (via configurable zcashd RPC) for transparent ZEC transfers (PRODUCTION READY)
- Light Protocol for ZK-compressed transfers (98% cost reduction)

**Third-Party Services**
- Neon Database provides serverless PostgreSQL hosting
- Google Fonts serves Orbitron and Share Tech Mono typography
- No external analytics or tracking services

**Key Libraries**
- @noble/curves and @noble/hashes for cryptographic primitives
- @scure/bip32 and @scure/bip39 for HD wallet derivation
- tweetnacl for Ed25519 signatures
- Framer Motion for UI animations (if added)
- Lucide React for icon system