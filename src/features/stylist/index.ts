export {
  compactCatalogForStylist,
  type CompactStylistItem
} from "./engine/catalogCompactor";
export {
  sanitizeGeneratedLooks,
  type RawLookCandidate,
  type SanitizedLookProposal
} from "./engine/lookSanitizer";
export {
  StylistService,
  createFirestoreStylistAdapter,
  type StylistAdapter
} from "./services/stylistService";
export { FlatLayCollage, type EditableSingleSlotKey } from "./components/FlatLayCollage";
export { StylistPage } from "./pages/StylistPage";
