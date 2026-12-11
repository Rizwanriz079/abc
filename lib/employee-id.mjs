// Reserve each day's numbers centrally, across companies and branches.
export async function issueEmployeeIds(db, people, now = new Date()) {
 const groups = new Map();
 for (const person of people) {
  if (person.role === 'Super Admin' || person.employeeCode) continue;
  const timeZone = person.branch === 'Kerala' ? 'Asia/Kolkata' : 'Asia/Dubai';
  const day = new Intl.DateTimeFormat('sv-SE', {timeZone, year:'numeric', month:'2-digit', day:'2-digit'}).format(now).slice(2).replaceAll('-', '');
  if (!groups.has(day)) groups.set(day, []);
  groups.get(day).push(person);
 }
 for (const [day, members] of groups) {
  const result = await db.prepare(
   'INSERT INTO employee_sequence(day,last_number) VALUES(?,?) ON CONFLICT(day) DO UPDATE SET last_number=last_number+excluded.last_number RETURNING last_number'
  ).bind(day, members.length).first();
  let next = result.last_number - members.length + 1;
  for (const member of members) member.employeeCode = 'EMP' + day + String(next++).padStart(3,'0');
 }
 return groups.size > 0;
}
