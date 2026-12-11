export const agencyServices=['Social media management','Paid advertising','SEO & content','Brand strategy','Full-service marketing',
 'Logo design','Graphic design','Product photography','Reels production','Content writing',
 'Email marketing','WhatsApp marketing','Influencer marketing','Google Ads','Meta Ads',
 'Local SEO','E-commerce development','Landing page design','Website maintenance'];
export const supportedServices=[...agencyServices,'Interior design','Wall finishing','Design + build','Video production','Website development','Website + SEO','SEO only'];
export function serviceName(value) {
 const name = typeof value === 'string' ? value.trim() : '';
 if (!name || name.length > 120 || /[\u0000-\u001f\u007f]/.test(name)) throw Error('Enter a service name between 1 and 120 characters.');
 return supportedServices.find(service => service.toLowerCase() === name.toLowerCase()) || name;
}
export const deliveryServices=['Website development','Website + SEO','SEO only','SEO & content'];
export const projectManagers=['Super Admin','Admin','Operations Manager','Project Manager'];
export const dispatchers=['Super Admin','Admin','Operations Manager'];
export const managerLogins=[...projectManagers,'Finance Manager','Sales Manager','HR Manager','Social Media Manager'];
export function managerSignIn(profile, job){
 return managerLogins.includes(profile)||job?.managerSignIn===true||/\b(?:manager|head)\b/i.test(job?.name||'');
}
export function managerHome(profile,access){
 const pages={
  Finance:'finance','Finance Manager':'finance',HR:'people','HR Manager':'people',
  'Sales Manager':'sales','Sales Executive':'sales','Operations Manager':'clients',
  'Project Manager':'clients',Admin:'clients',Marketing:'campaigns','Social Media Manager':'campaigns',
  Inventory:'stock','SEO Specialist':'research'
 };
 const preferred=pages[profile];return access.includes(preferred)?preferred:'work';
}
export function deliverables(scope){
 if(!deliveryServices.includes(scope))return [];
 return [ ...(scope.startsWith('Website')?['website']:[]), ...(scope!=='Website development'?['seo']:[]) ];
}
