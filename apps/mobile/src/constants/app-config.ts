import { DappIdentity } from '@solana-mobile/seeker-connect-react-native'
import { createSolanaMainnet, SolanaCluster } from '@wallet-ui/react-native-kit'

// Mainnet only. Seeker Connect and the template's wallet provider both read this, so the wallet always sees one app on one chain.
export class AppConfig {
  // usemirra.xyz/.well-known/assetlinks.json names this app's signing key, so wallets can verify it.
  static identity: DappIdentity = { name: 'Mirra', uri: 'https://usemirra.xyz', icon: 'favicon.png' }
  static chain = 'solana:mainnet' as const
  static networks: SolanaCluster[] = [createSolanaMainnet({ url: 'https://api.mainnet-beta.solana.com' })]
}
