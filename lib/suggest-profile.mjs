const departments = [
  [/^(hr|human resources?)$/, 'HR', 'HR Manager'],
  [/^(finance|accounts?|accounting|accounting and finance)$/, 'Finance', 'Finance Manager'],
  [/^sales?$/, 'Sales Executive', 'Sales Manager'],
  [/^(ops|operations?)$/, 'Employee', 'Operations Manager'],
  [/^projects?$/, 'Employee', 'Project Manager'],
  [/^(seo|seo manager)$/, 'SEO Specialist'],
  [/^social media( handling| marketing)?$/, 'Marketing', 'Social Media Manager'],
  [/^(design|creative)$/, 'Designer'],
  [/^(marketing|digital marketing)$/, 'Marketing'],
  [/^(inventory|purchase|purchasing|inventory and purchasing)$/, 'Inventory'],
  [/^(web|website) development$/, 'Website Developer']
];
const normalize = value => value.toLowerCase().replace(/&/g, ' and ').replace(/[^a-z0-9]+/g, ' ').trim();
export function suggestProfile(department, title, profiles) {
  const name = normalize(title);
  const exact = profiles.find(profile => normalize(profile) === name);
  if (exact) return exact;
  const team = departments.find(([pattern]) => pattern.test(normalize(department)));
  const candidate = team && (/\b(manager|head)\b/.test(name) ? team[2] || team[1] : team[1]);
  return profiles.includes(candidate) ? candidate : 'Employee';
}
