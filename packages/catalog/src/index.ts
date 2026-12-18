export * from "./types";
export * from "./memory";
export * from "./seed";

import { InMemoryCatalogRepository } from "./memory";
import { SAMPLE_CUSTOM_ATTRIBUTES, SAMPLE_INSTITUTIONS, SAMPLE_OPPORTUNITIES, SAMPLE_PROGRAMS } from "./seed";

export function sampleCatalog(): InMemoryCatalogRepository {
  return new InMemoryCatalogRepository({
    institutions: SAMPLE_INSTITUTIONS,
    programs: SAMPLE_PROGRAMS,
    opportunities: SAMPLE_OPPORTUNITIES,
    customAttributes: SAMPLE_CUSTOM_ATTRIBUTES,
  });
}
