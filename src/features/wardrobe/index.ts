export { filterWardrobeItems, type WardrobeFilterState } from "./services/wardrobeFilters";
export {
  WardrobeService,
  cleanItemFromOutfitSlots,
  createFirestoreWardrobeAdapter,
  type WardrobePersistenceAdapter
} from "./services/wardrobeService";
export { PrivateGarmentImage } from "./components/PrivateGarmentImage";
export { GarmentDetailModal, type GarmentEditablePatch } from "./components/GarmentDetailModal";
export { WardrobePage } from "./pages/WardrobePage";
