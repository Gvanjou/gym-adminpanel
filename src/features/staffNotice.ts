import type { Lang } from '@/i18n';

/*
 * The staff privacy notice (Legal 49, brand/legal/staff/staff-privacy-notice.md): the en is final, the ka a draft for
 * the founder's pass. This text ships with the staff-record clean-up (20270120, 20270122; Legal 49 D1 and D2), since
 * its "after you leave" lines say what that SQL does (Legal 147 SN2). A change that matters moves STAFF_NOTICE_VERSION,
 * and every member sees the notice once more.
 */
export const STAFF_NOTICE_VERSION = '2026-12-18';

/** The same details as the website's privacy policy (web/src/features/legal/controller.ts); change both together. */
export interface Controller {
  name: string;
  idCode: string;
  address: string;
  email: string;
}
export const CONTROLLER: Controller = { name: '[Company name]', idCode: '[ID code]', address: '[Legal address]', email: '[contact email]' };

/** A paragraph, a titled paragraph, or a titled list whose items lead with a bold label. */
export type NoticeBlock = { p: string; h?: string } | { h: string; ul: { b: string; t: string }[] };
export interface StaffNotice {
  title: string;
  blocks: NoticeBlock[];
}

function en(c: Controller): StaffNotice {
  return {
    title: 'Privacy notice for GymUp staff',
    blocks: [
      { p: 'This notice explains what the GymUp admin panel records about you as a member of our staff, why, and for how long. It is separate from our privacy policy for members, which covers the customer data you work with.' },
      { h: 'Who is responsible', p: `${c.name}, identification code ${c.idCode}, ${c.address}, Georgia. Questions: ${c.email}.` },
      {
        h: 'What we record about you, and why',
        ul: [
          { b: 'Your staff record:', t: 'your name, email, role, status (invited, active or switched off), who invited you and when the invitation ends, until when you can set up your authenticator (24 hours after the invitation ends or after a reset), when you last signed in, when you were switched off, and when your record was made or changed. We need it to give you access that fits your role. Legal ground: your contract or engagement with us.' },
          { b: 'Signing in:', t: 'a one-time code sent to your email, or Google or Apple sign-in with the email on the staff list. Your email is also kept as a sign-in user in our sign-in service. Legal ground: contract.' },
          { b: 'Your authenticator:', t: 'the secret of your authenticator app (sealed, so it can\'t be read even in our database), which code step you used last (so a code can\'t be reused) and 10 recovery codes (stored only as hashes). Legal ground: our duty to keep personal data secure.' },
          { b: 'Your sessions:', t: 'a hashed session token, when the session started, when it was last used (to the nearest 5 minutes), when it ends (after 12 hours) or was ended, and when you passed the authenticator step. No IP address and no browser details are stored. Legal ground: contract and security.' },
          { b: 'The access log:', t: 'every customer record you open (at most one entry per customer every 15 minutes), every search of the customer list (how many accounts matched, never what you typed), and every change you make: Pro, renewal, sign-out or deletion of a customer, exports, content, settings, budgets, promo codes and campaigns, leaderboards, error reports, and changes to staff. Your sign-ins and authenticator set-up, use of a recovery code and resets are logged too, and when you read this notice and accept the undertaking. An entry has the time, you, the action, what it concerned, and the before and after values. Legal ground: the law\'s requirement to log access to personal data, and our legitimate interest in being able to show who did what. Nobody can change or delete an entry before its time, ourselves included.' },
          { b: 'Limits against abuse:', t: 'counts of sign-in and authenticator attempts, kept as coded (hashed) values of your email, staff ID, session or IP address, never the address itself. Legal ground: our legitimate interest in security.' },
          { b: 'Cookies in the panel:', t: '__Host-gsa_session keeps you signed in (up to 12 hours); __Host-gsa_not_invited shows the "not invited" notice after a sign-in with an email that isn\'t on the list (10 minutes); gsa_lang (your language) and gsa_theme (light or dark) last 1 year. They are needed for the panel to work. The campaign form keeps a new code in your browser\'s session storage until it has been shown once.' },
          { b: 'Error reports', t: 'from the panel carry no information about you: no name, email, address, page address or cookies.' },
        ],
      },
      {
        h: 'Who sees it',
        ul: [
          { b: '', t: 'Owners and admins see the staff list (name, email, role, status, last sign-in, open sessions, whether the authenticator is set up) and the access log with names and emails.' },
          { b: '', t: 'An owner or admin can see that you changed the AI budget.' },
          { b: '', t: 'Our processors: Supabase (database and sign-in, data in Australia), Vercel (hosts the panel, EU, Frankfurt), the email service that sends your sign-in codes, and Google or Apple if you sign in with them (United States).' },
          { b: '', t: 'We give data to authorities only when Georgian law requires it.' },
        ],
      },
      {
        h: 'How long',
        ul: [
          { b: '', t: 'Sessions: deleted 30 days after they end.' },
          { b: '', t: 'Limits against abuse: 24 hours.' },
          { b: '', t: 'The access log: 3 years, then deleted automatically.' },
          { b: '', t: 'Your staff record: while you work with us. After you leave, it is switched off at once and all your sessions end.' },
          { b: '', t: 'After you leave: your name, email and authenticator are removed 3 years after you were switched off, and your entries in the access log then show only a staff number.' },
          { b: '', t: 'Your sign-in user is deleted when you are switched off, unless you also use it for your own GymUp account.' },
        ],
      },
      { h: 'Your rights', p: 'You can ask to see the data about you, including your own access log entries, and to have wrong details corrected. You can\'t have access-log entries deleted or changed before their time: the log exists so that access can be checked. You can complain to the State Audit Office of Georgia or go to court.' },
      { h: 'Changes', p: 'If this notice changes, we tell you in the panel before the change applies.' },
    ],
  };
}

function ka(c: Controller): StaffNotice {
  return {
    title: 'კონფიდენციალურობის შეტყობინება GymUp-ის თანამშრომლებისთვის', // ka draft: Gemini pass
    blocks: [
      { p: 'ეს შეტყობინება განმარტავს, რას აღრიცხავს GymUp-ის ადმინისტრაციული პანელი თქვენზე, როგორც ჩვენს თანამშრომელზე, რატომ და რამდენ ხანს. ის განსხვავდება ჩვენი წევრებისთვის განკუთვნილი კონფიდენციალურობის პოლიტიკისგან, რომელიც იმ კლიენტების მონაცემებს ეხება, რომლებთანაც მუშაობთ.' }, // ka draft: Gemini pass
      { h: 'ვინ არის პასუხისმგებელი', p: `${c.name}, საიდენტიფიკაციო კოდი ${c.idCode}, ${c.address}, საქართველო. კითხვებისთვის: ${c.email}.` }, // ka draft: Gemini pass
      {
        h: 'რას ვაღრიცხავთ თქვენზე და რატომ', // ka draft: Gemini pass
        ul: [
          { b: 'თანამშრომლის ჩანაწერი:', t: 'თქვენი სახელი, ელფოსტა, როლი, სტატუსი (მოწვეული, აქტიური ან გამორთული), ვინ მოგიწვიათ და როდის იწურება მოწვევა, როდემდე შეგიძლიათ ავთენტიფიკატორის დაყენება (მოწვევის ვადის ამოწურვიდან ან განულებიდან 24 საათის განმავლობაში), როდის შეხვედით ბოლოს, როდის გამოგერთოთ წვდომა და როდის შეიქმნა ან შეიცვალა ჩანაწერი. ეს საჭიროა, რომ თქვენს როლს შესაბამისი წვდომა მოგცეთ. სამართლებრივი საფუძველი: ჩვენთან თქვენი ხელშეკრულება ან შეთანხმება.' }, // ka draft: Gemini pass
          { b: 'შესვლა:', t: 'თქვენს ელფოსტაზე გამოგზავნილი ერთჯერადი კოდი, ან Google-ით ან Apple-ით შესვლა იმ ელფოსტით, რომელიც თანამშრომლების სიაშია. თქვენი ელფოსტა ჩვენს შესვლის სერვისშიც ინახება, როგორც მომხმარებელი. სამართლებრივი საფუძველი: ხელშეკრულება.' }, // ka draft: Gemini pass
          { b: 'ავთენტიფიკატორი:', t: 'თქვენი ავთენტიფიკატორის აპის საიდუმლო (დაშიფრული, ისე, რომ ჩვენს ბაზაშიც ვერ წაიკითხება), ბოლოს გამოყენებული კოდის ნაბიჯი (რომ კოდი ხელახლა ვერ გამოიყენონ) და 10 აღდგენის კოდი (მხოლოდ ჰეშის სახით). სამართლებრივი საფუძველი: პერსონალური მონაცემების დაცვის ჩვენი ვალდებულება.' }, // ka draft: Gemini pass
          { b: 'სესიები:', t: 'სესიის ტოკენის ჰეში, როდის დაიწყო სესია, როდის გამოიყენეთ ბოლოს (5 წუთის სიზუსტით), როდის მთავრდება (12 საათის შემდეგ) ან როდის დასრულდა, და როდის გაიარეთ ავთენტიფიკატორის ნაბიჯი. IP მისამართი და ბრაუზერის მონაცემები არ ინახება. სამართლებრივი საფუძველი: ხელშეკრულება და უსაფრთხოება.' }, // ka draft: Gemini pass
          { b: 'წვდომის ჟურნალი:', t: 'კლიენტის ყოველი ჩანაწერი, რომელსაც ხსნით (ერთ კლიენტზე არაუმეტეს ერთი ჩანაწერისა ყოველ 15 წუთში), '
            // ka draft: Gemini pass (Legal 91)
            + 'კლიენტების სიაში ყოველი ძიება (რამდენი ანგარიში მოიძებნა და არა ის, რაც აკრიფეთ), '
            + 'და ყოველი ცვლილება, რომელსაც აკეთებთ: Pro, განახლება, კლიენტის გამოსვლა ან წაშლა, ექსპორტი, კონტენტი, პარამეტრები, ბიუჯეტები, პრომოკოდები და კამპანიები, ლიდერბორდები, შეცდომების ანგარიშები და თანამშრომლების ცვლილებები. აღირიცხება ასევე თქვენი შესვლები, ავთენტიფიკატორის დაყენება, აღდგენის კოდის გამოყენება და განულება, ასევე ის, როდის წაიკითხეთ ეს შეტყობინება და როდის დაეთანხმეთ ვალდებულებას. ჩანაწერი შეიცავს დროს, თქვენ, მოქმედებას, რას ეხებოდა და მნიშვნელობებს ცვლილებამდე და მის შემდეგ. სამართლებრივი საფუძველი: კანონის მოთხოვნა, აღირიცხოს პერსონალურ მონაცემებზე წვდომა, და ჩვენი კანონიერი ინტერესი, შეგვეძლოს ვაჩვენოთ, ვინ რა გააკეთა. ჩანაწერის შეცვლა ან ვადამდე წაშლა არავის შეუძლია, მათ შორის ჩვენც.' }, // ka draft: Gemini pass
          { b: 'ბოროტად გამოყენების შეზღუდვები:', t: 'შესვლისა და ავთენტიფიკატორის მცდელობების რაოდენობა, რომელიც ინახება თქვენი ელფოსტის, თანამშრომლის ID-ის, სესიის ან IP მისამართის კოდირებული (ჰეშირებული) მნიშვნელობით და არასდროს — თავად მისამართით. სამართლებრივი საფუძველი: ჩვენი კანონიერი ინტერესი უსაფრთხოების დაცვაში.' }, // ka draft: Gemini pass
          { b: 'Cookie ფაილები პანელში:', t: '__Host-gsa_session გინარჩუნებთ შესვლას (12 საათამდე); __Host-gsa_not_invited აჩვენებს შეტყობინებას „არ ხართ მოწვეული“, თუ სიაში არარსებული ელფოსტით შეხვედით (10 წუთი); gsa_lang (ენა) და gsa_theme (ღია ან მუქი თემა) — 1 წელი. ისინი პანელის მუშაობისთვის აუცილებელია. კამპანიის ფორმა ახალ კოდს ბრაუზერის სესიის მეხსიერებაში ინახავს, სანამ ერთხელ გამოჩნდება.' }, // ka draft: Gemini pass
          { b: 'შეცდომების ანგარიშები', t: 'პანელიდან თქვენზე ინფორმაციას არ შეიცავს: არც სახელს, ელფოსტას, მისამართს, გვერდის მისამართს და არც cookie ფაილებს.' }, // ka draft: Gemini pass
        ],
      },
      {
        h: 'ვინ ხედავს', // ka draft: Gemini pass
        ul: [
          { b: '', t: 'მფლობელები და ადმინისტრატორები ხედავენ თანამშრომლების სიას (სახელი, ელფოსტა, როლი, სტატუსი, ბოლო შესვლა, ღია სესიები, დაყენებულია თუ არა ავთენტიფიკატორი) და წვდომის ჟურნალს სახელებითა და ელფოსტებით.' }, // ka draft: Gemini pass
          { b: '', t: 'მფლობელი ან ადმინისტრატორი ხედავს, რომ AI ბიუჯეტი თქვენ შეცვალეთ.' }, // ka draft: Gemini pass
          { b: '', t: 'ჩვენი დამმუშავებლები: Supabase (ბაზა და შესვლა, მონაცემები ავსტრალიაში), Vercel (პანელის ჰოსტინგი, ევროკავშირი, ფრანკფურტი), ელფოსტის სერვისი, რომელიც შესვლის კოდებს გიგზავნით, და Google ან Apple, თუ მათით შედიხართ (აშშ).' }, // ka draft: Gemini pass
          { b: '', t: 'მონაცემებს ხელისუფლებას მხოლოდ მაშინ გადავცემთ, როცა ამას საქართველოს კანონი მოითხოვს.' }, // ka draft: Gemini pass
        ],
      },
      {
        h: 'რამდენ ხანს', // ka draft: Gemini pass
        ul: [
          { b: '', t: 'სესიები: დასრულებიდან 30 დღეში იშლება.' }, // ka draft: Gemini pass
          { b: '', t: 'ბოროტად გამოყენების შეზღუდვები: 24 საათი.' }, // ka draft: Gemini pass
          { b: '', t: 'წვდომის ჟურნალი: 3 წელი, შემდეგ ავტომატურად იშლება.' }, // ka draft: Gemini pass
          { b: '', t: 'თანამშრომლის ჩანაწერი: სანამ ჩვენთან მუშაობთ. წასვლისას ის მაშინვე გამოირთვება და ყველა სესია სრულდება.' }, // ka draft: Gemini pass
          { b: '', t: 'წასვლის შემდეგ: თქვენი სახელი, ელფოსტა და ავთენტიფიკატორი იშლება წვდომის გამორთვიდან 3 წლის შემდეგ, ხოლო წვდომის ჟურნალში თქვენს ჩანაწერებთან ამის შემდეგ მხოლოდ თანამშრომლის ნომერი ჩანს.' }, // ka draft: Gemini pass
          { b: '', t: 'სისტემაში შესვლის მომხმარებელი იშლება, როცა გაგითიშავენ, თუ იმავეს GymUp-ის საკუთარი ანგარიშისთვისაც არ იყენებთ.' }, // ka draft: Gemini pass
        ],
      },
      { h: 'თქვენი უფლებები', p: 'შეგიძლიათ მოითხოვოთ თქვენზე არსებული მონაცემების ნახვა, მათ შორის თქვენი წვდომის ჟურნალის ჩანაწერებისა, და არასწორი მონაცემების გასწორება. წვდომის ჟურნალის ჩანაწერების წაშლას ან შეცვლას ვადამდე ვერ მოითხოვთ: ჟურნალი იმისთვის არსებობს, რომ წვდომის შემოწმება შესაძლებელი იყოს. შეგიძლიათ მიმართოთ საქართველოს სახელმწიფო აუდიტის სამსახურს ან სასამართლოს.' }, // ka draft: Gemini pass
      { h: 'ცვლილებები', p: 'თუ ეს შეტყობინება შეიცვლება, ცვლილების ძალაში შესვლამდე პანელში გაცნობებთ.' }, // ka draft: Gemini pass
    ],
  };
}

export const staffNotice = (lang: Lang, c: Controller = CONTROLLER): StaffNotice => (lang === 'ka' ? ka(c) : en(c));
