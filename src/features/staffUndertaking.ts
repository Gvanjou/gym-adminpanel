import type { Lang } from '@/i18n';

/*
 * The staff confidentiality undertaking (Legal 62 Part A, brand/legal/staff/confidentiality-and-access.md): en final,
 * ka a draft for the founder's pass. Every member accepts it before using the panel, the owner included; the api keeps
 * the acceptance as a `staff.undertaking_accepted` audit row with its time. A change that matters moves the version,
 * and every member accepts it once more. `**…**` marks the words Part A sets in bold.
 */
export const STAFF_UNDERTAKING_VERSION = '2026-12-12';

/** Part A leaves the incident lead open until the company names one (go-live list); change both languages together. */
const INCIDENT_LEAD: Record<Lang, string> = { en: '[incident lead]', ka: '[ინციდენტის ხელმძღვანელს]' };

export interface StaffUndertaking {
  title: string;
  intro: string;
  points: string[];
}

function en(name: string, role: string, lead: string): StaffUndertaking {
  return {
    title: 'GymUp staff confidentiality undertaking',
    intro: `I, ${name}, ${role}, will have access to personal data of GymUp members through the staff panel and related systems. I undertake that:`,
    points: [
      'I will look at, change, export or delete a member\'s data **only when my work needs it** (answering that member, a payment issue, a data request, an incident), and only as much as the task needs.',
      'I will **not disclose** any member\'s data to anyone outside the team, or to colleagues who don\'t need it, in any form: text, screenshot, photo or memory.',
      'I will **not copy** members\' data out of the panel: no screenshots, no exports to my own devices or accounts, no pasting into other tools (including AI tools), except a data-request export sent to that member as the procedure says.',
      'I will keep my sign-in safe: my own account only, the authenticator on a device only I use, no sharing, and I\'ll sign out on shared computers.',
      `I will **report at once** to ${lead} anything that may be a breach: a mistake, a lost device, a suspicious sign-in, data sent to the wrong person.`,
      'I know that every view, change and export I make in the panel is **recorded** and reviewed.',
      'These duties **continue after my access ends**, for as long as the data stays confidential. When I leave, I will return or delete any GymUp data I hold.',
      'I understand that breaking this undertaking can lead to removal of access, ending of my contract, liability for damage, and in serious cases criminal liability under Georgian law.',
    ],
  };
}

function ka(name: string, role: string, lead: string): StaffUndertaking {
  return {
    title: 'GymUp-ის თანამშრომლის კონფიდენციალურობის ვალდებულება', // ka draft: Gemini pass
    intro: `მე, ${name}, ${role}, თანამშრომლების პანელისა და დაკავშირებული სისტემების მეშვეობით წვდომა მექნება GymUp-ის წევრების პერსონალურ მონაცემებზე. ვკისრულობ, რომ:`, // ka draft: Gemini pass
    points: [
      'წევრის მონაცემებს ვნახავ, შევცვლი, გავიტან ან წავშლი **მხოლოდ მაშინ, როცა ეს ჩემს სამუშაოს სჭირდება** (ამ წევრისთვის პასუხი, გადახდის საკითხი, მონაცემების მოთხოვნა, ინციდენტი) და მხოლოდ იმდენს, რამდენსაც ამოცანა მოითხოვს.', // ka draft: Gemini pass
      '**არ გავუმჟღავნებ** წევრის მონაცემებს გუნდის გარეთ არავის, ან კოლეგებს, რომლებსაც ისინი არ სჭირდებათ, არანაირი ფორმით: ტექსტით, ეკრანის სურათით, ფოტოთი ან მეხსიერებით.', // ka draft: Gemini pass
      '**არ გადავიტან** წევრების მონაცემებს პანელიდან: არც ეკრანის სურათები, არც ჩემს მოწყობილობებზე ან ანგარიშებზე გატანა, არც სხვა ხელსაწყოებში ჩასმა (მათ შორის AI ხელსაწყოებში), გარდა მონაცემების მოთხოვნის პასუხისა, რომელიც პროცედურის მიხედვით თავად ამ წევრს ეგზავნება.', // ka draft: Gemini pass
      'დავიცავ ჩემს შესვლას: მხოლოდ ჩემი ანგარიში, ავთენტიფიკატორი მხოლოდ ჩემს მოწყობილობაზე, არავისთვის გაზიარება, და საერთო კომპიუტერზე სისტემიდან გამოსვლა.', // ka draft: Gemini pass
      `**დაუყოვნებლივ შევატყობინებ** ${lead} ყველაფერს, რაც შეიძლება დარღვევა იყოს: შეცდომა, დაკარგული მოწყობილობა, საეჭვო შესვლა, სხვა პირისთვის გაგზავნილი მონაცემები.`, // ka draft: Gemini pass
      'ვიცი, რომ ჩემი ყოველი ნახვა, ცვლილება და გატანა პანელში **აღირიცხება** და მოწმდება.', // ka draft: Gemini pass
      'ეს ვალდებულებები **ძალაში რჩება წვდომის დასრულების შემდეგაც**, სანამ მონაცემები კონფიდენციალურია. წასვლისას დავაბრუნებ ან წავშლი ჩემთან არსებულ GymUp-ის ნებისმიერ მონაცემს.', // ka draft: Gemini pass
      'მესმის, რომ ამ ვალდებულების დარღვევამ შეიძლება გამოიწვიოს წვდომის მოხსნა, ხელშეკრულების შეწყვეტა, ზიანისთვის პასუხისმგებლობა, ხოლო მძიმე შემთხვევაში საქართველოს კანონმდებლობით სისხლისსამართლებრივი პასუხისმგებლობა.', // ka draft: Gemini pass
    ],
  };
}

/** Part A for this member: their own name and role stand where the paper form leaves blanks. */
export const staffUndertaking = (lang: Lang, name: string, role: string): StaffUndertaking =>
  (lang === 'ka' ? ka : en)(name, role, INCIDENT_LEAD[lang]);

/** A point split at its `**` marks: odd pieces are the bold words. */
export const boldParts = (text: string): string[] => text.split('**');
