import { sectionColors, validSectionAppearance } from './design.js';
import pages from './pages.js';
const detailsBySection = {
  '/et_pb_section_4': ['sponsorLogo'],
};
for (const page of Object.values(pages)) {
  for (const section of page.content) {
    if (section.rows?.flat(2).some(module => module.type === 'registration' || module.type === 'volunteer')) {
      detailsBySection[section.id] = ['formPanel', 'formField', 'formFieldText', 'formBorder', 'formAccent'];
    }
  }
}

const sectionsByPage = Object.fromEntries(Object.entries(pages).map(([route, page]) => [
  route,
  route.endsWith('/om-festivalen/')
    ? [...page.sections, {id:'/om-festivalen/actions', name:'Participation and partner links'}]
    : page.sections.map(section => ({ ...section, detailRoles: detailsBySection[section.id] ?? [] })),
]));
export const getSectionsByPage = () => sectionsByPage;
const sectionIds = new Set(Object.values(sectionsByPage).flatMap(sections => sections.map(section => section.id)));
export function validSectionColors(edits, colors = sectionColors) {
  return Object.entries(edits).every(([id,color])=>sectionIds.has(id) && typeof color === 'string' && Object.hasOwn(colors,color));
}

export function validSectionAppearances(edits, colors = sectionColors) {
  return Object.entries(edits).every(([id, appearance]) => {
    // Older drafts can still carry the retired press tile colour.
    const detailRoles = id === '/pressekit/et_pb_section_1' ? ['pressTile'] : detailsBySection[id];
    return sectionIds.has(id) && validSectionAppearance(appearance, colors, detailRoles);
  });
}
