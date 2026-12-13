import { DappIdentity } from '@solana-mobile/seeker-connect-react-native'
import { createSolanaMainnet, SolanaCluster } from '@wallet-ui/react-native-kit'

// Mainnet only. Seeker Connect and the template's wallet provider both read this, so the wallet always sees one app on one chain.
export class AppConfig {
  static identity: DappIdentity = { name: 'Mirra', uri: 'https://github.com/yjm26/mirra' }
  static chain = 'solana:mainnet' as const
  static networks: SolanaCluster[] = [createSolanaMainnet({ url: 'https://api.mainnet-beta.solana.com' })]
}
