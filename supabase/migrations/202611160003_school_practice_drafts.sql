begin;

-- Original diagnostic activities. Drafts require editorial review before release.
-- No questions or passages from the research archive are included.

insert into public.mr_questions(id,subject,skill,difficulty) values('98010000-0000-0000-0000-000000000001','Mathematics','Fractions','developing');
insert into public.mr_question_versions(id,question_id,version,stem,options,provenance) values('98020000-0000-0000-0000-000000000001','98010000-0000-0000-0000-000000000001',1,'A jug holds 1.2 litres. Nia pours out three eighths of the water. How many millilitres are left?','[{"id":"A","text":"450 mL"},{"id":"B","text":"750 mL"},{"id":"C","text":"375 mL"},{"id":"D","text":"825 mL"}]','Original MyRank school-route skills practice. Independent editorial review pending.');
insert into myrank_private.answer_keys(question_version_id,correct_answer,explanation) values('98020000-0000-0000-0000-000000000001','B','1.2 litres is 1,200 mL. Five eighths remain, so divide by 8 and multiply by 5 to get 750 mL.');
insert into public.mr_questions(id,subject,skill,difficulty) values('98010000-0000-0000-0000-000000000002','Mathematics','Ratio','developing');
insert into public.mr_question_versions(id,question_id,version,stem,options,provenance) values('98020000-0000-0000-0000-000000000002','98010000-0000-0000-0000-000000000002',1,'A stall sells red and green apples in the ratio 3:5. It sells 16 more green apples than red apples. How many apples does it sell altogether?','[{"id":"A","text":"40"},{"id":"B","text":"48"},{"id":"C","text":"56"},{"id":"D","text":"64"}]','Original MyRank school-route skills practice. Independent editorial review pending.');
insert into myrank_private.answer_keys(question_version_id,correct_answer,explanation) values('98020000-0000-0000-0000-000000000002','D','The difference of two parts is 16. Each part is 8, and eight parts make 64.');
insert into public.mr_questions(id,subject,skill,difficulty) values('98010000-0000-0000-0000-000000000003','Mathematics','Percentages','developing');
insert into public.mr_question_versions(id,question_id,version,stem,options,provenance) values('98020000-0000-0000-0000-000000000003','98010000-0000-0000-0000-000000000003',1,'A book costs £24 before a sale. The sale price is 15% lower. What is the sale price?','[{"id":"A","text":"£20.40"},{"id":"B","text":"£18.00"},{"id":"C","text":"£21.60"},{"id":"D","text":"£3.60"}]','Original MyRank school-route skills practice. Independent editorial review pending.');
insert into myrank_private.answer_keys(question_version_id,correct_answer,explanation) values('98020000-0000-0000-0000-000000000003','A','Find 10% (£2.40) and 5% (£1.20), then subtract £3.60 from £24.');
insert into public.mr_questions(id,subject,skill,difficulty) values('98010000-0000-0000-0000-000000000004','Mathematics','Arithmetic','developing');
insert into public.mr_question_versions(id,question_id,version,stem,options,provenance) values('98020000-0000-0000-0000-000000000004','98010000-0000-0000-0000-000000000004',1,'A sequence starts 43, 56, 69, 82. It increases by the same amount each time. What is the eighth term?','[{"id":"A","text":"121"},{"id":"B","text":"134"},{"id":"C","text":"147"},{"id":"D","text":"104"}]','Original MyRank school-route skills practice. Independent editorial review pending.');
insert into myrank_private.answer_keys(question_version_id,correct_answer,explanation) values('98020000-0000-0000-0000-000000000004','B','Each increase is 13. The eighth term is seven increases after 43, so 43 + 91 = 134.');
insert into public.mr_questions(id,subject,skill,difficulty) values('98010000-0000-0000-0000-000000000005','Mathematics','Fractions','developing');
insert into public.mr_question_versions(id,question_id,version,stem,options,provenance) values('98020000-0000-0000-0000-000000000005','98010000-0000-0000-0000-000000000005',1,'A ribbon 2 metres long is cut into four equal pieces. A fifth of one piece is trimmed off. How long is that trimmed piece?','[{"id":"A","text":"40 cm"},{"id":"B","text":"25 cm"},{"id":"C","text":"20 cm"},{"id":"D","text":"10 cm"}]','Original MyRank school-route skills practice. Independent editorial review pending.');
insert into myrank_private.answer_keys(question_version_id,correct_answer,explanation) values('98020000-0000-0000-0000-000000000005','D','Each piece is 50 cm. A fifth of 50 cm is 10 cm.');
insert into public.mr_questions(id,subject,skill,difficulty) values('98010000-0000-0000-0000-000000000006','Mathematics','Ratio','developing');
insert into public.mr_question_versions(id,question_id,version,stem,options,provenance) values('98020000-0000-0000-0000-000000000006','98010000-0000-0000-0000-000000000006',1,'A model garden is drawn at a scale of 1 cm to 2 m. A rectangular lawn measures 3 cm by 4 cm on the drawing. What is its real area?','[{"id":"A","text":"24 m²"},{"id":"B","text":"48 m²"},{"id":"C","text":"12 m²"},{"id":"D","text":"14 m²"}]','Original MyRank school-route skills practice. Independent editorial review pending.');
insert into myrank_private.answer_keys(question_version_id,correct_answer,explanation) values('98020000-0000-0000-0000-000000000006','B','The real lengths are 6 m and 8 m. Their product gives an area of 48 m².');
insert into public.mr_questions(id,subject,skill,difficulty) values('98010000-0000-0000-0000-000000000007','English','Inference','developing');
insert into public.mr_question_versions(id,question_id,version,stem,options,provenance) values('98020000-0000-0000-0000-000000000007','98010000-0000-0000-0000-000000000007',1,'Read: ‘The others hurried for the bus. Leena took one step after them, then heard a yelp beneath the gate. She put her travel card back in her pocket and knelt by the gap.’ What is best supported by Leena’s actions?','[{"id":"A","text":"She has lost her travel card."},{"id":"B","text":"She expects the bus to wait for her."},{"id":"C","text":"She has decided to investigate the sound first."},{"id":"D","text":"She already knows what made the sound."}]','Original MyRank school-route skills practice. Independent editorial review pending.');
insert into myrank_private.answer_keys(question_version_id,correct_answer,explanation) values('98020000-0000-0000-0000-000000000007','C','Putting away the card and kneeling by the gap show that Leena turns her attention to the yelp.');
insert into public.mr_questions(id,subject,skill,difficulty) values('98010000-0000-0000-0000-000000000008','English','Vocabulary context','developing');
insert into public.mr_question_versions(id,question_id,version,stem,options,provenance) values('98020000-0000-0000-0000-000000000008','98010000-0000-0000-0000-000000000008',1,'Read: ‘There was a brief lull in the wind, and in that small silence I heard the latch click.’ What does ‘lull’ mean here?','[{"id":"A","text":"A sudden gust"},{"id":"B","text":"A short pause"},{"id":"C","text":"A loud echo"},{"id":"D","text":"A lasting change"}]','Original MyRank school-route skills practice. Independent editorial review pending.');
insert into myrank_private.answer_keys(question_version_id,correct_answer,explanation) values('98020000-0000-0000-0000-000000000008','B','The following description of a small silence shows that the wind eased for a short time.');
insert into public.mr_questions(id,subject,skill,difficulty) values('98010000-0000-0000-0000-000000000009','English','Reading comprehension','developing');
insert into public.mr_question_versions(id,question_id,version,stem,options,provenance) values('98020000-0000-0000-0000-000000000009','98010000-0000-0000-0000-000000000009',1,'Read: ‘We left the lantern on the step. Only when the fog lifted did we see the narrow path beside the wall.’ Which statement is given explicitly?','[{"id":"A","text":"The lantern was broken."},{"id":"B","text":"They could see the path before the fog lifted."},{"id":"C","text":"The path was beside the wall."},{"id":"D","text":"They were trying to reach a gate."}]','Original MyRank school-route skills practice. Independent editorial review pending.');
insert into myrank_private.answer_keys(question_version_id,correct_answer,explanation) values('98020000-0000-0000-0000-000000000009','C','The phrase ‘beside the wall’ gives the location of the path directly.');
insert into public.mr_questions(id,subject,skill,difficulty) values('98010000-0000-0000-0000-000000000010','English','Inference','developing');
insert into public.mr_question_versions(id,question_id,version,stem,options,provenance) values('98020000-0000-0000-0000-000000000010','98010000-0000-0000-0000-000000000010',1,'Read: ‘Jon folded the blank entry form into a neat square. At the noticeboard he slowed, unfolded it, and asked the caretaker for a pen.’ What does the change in Jon’s actions most strongly suggest?','[{"id":"A","text":"He has reconsidered whether to fill in the form."},{"id":"B","text":"He thinks the caretaker has lost a pen."},{"id":"C","text":"He has completed the form already."},{"id":"D","text":"He is certain the competition is cancelled."}]','Original MyRank school-route skills practice. Independent editorial review pending.');
insert into myrank_private.answer_keys(question_version_id,correct_answer,explanation) values('98020000-0000-0000-0000-000000000010','A','Jon unfolds the blank form and asks for a pen, which suggests he may now fill it in.');
insert into public.mr_questions(id,subject,skill,difficulty) values('98010000-0000-0000-0000-000000000011','English','Punctuation','developing');
insert into public.mr_question_versions(id,question_id,version,stem,options,provenance) values('98020000-0000-0000-0000-000000000011','98010000-0000-0000-0000-000000000011',1,'Which sentence uses punctuation correctly for direct speech?','[{"id":"A","text":"Maya asked ‘Can we start’?"},{"id":"B","text":"‘Can we start’. Maya asked."},{"id":"C","text":"‘Can we start,’ Maya asked?"},{"id":"D","text":"‘Can we start?’ Maya asked."}]','Original MyRank school-route skills practice. Independent editorial review pending.');
insert into myrank_private.answer_keys(question_version_id,correct_answer,explanation) values('98020000-0000-0000-0000-000000000011','D','The question mark belongs inside the speech marks because the words Maya speaks are a question.');
insert into public.mr_questions(id,subject,skill,difficulty) values('98010000-0000-0000-0000-000000000012','English','Vocabulary context','developing');
insert into public.mr_question_versions(id,question_id,version,stem,options,provenance) values('98020000-0000-0000-0000-000000000012','98010000-0000-0000-0000-000000000012',1,'Read: ‘The old pulley yielded at last, letting the bucket slide down towards the water.’ Which meaning of ‘yielded’ fits this sentence?','[{"id":"A","text":"Counted"},{"id":"B","text":"Gave way"},{"id":"C","text":"Increased"},{"id":"D","text":"Warned"}]','Original MyRank school-route skills practice. Independent editorial review pending.');
insert into myrank_private.answer_keys(question_version_id,correct_answer,explanation) values('98020000-0000-0000-0000-000000000012','B','The bucket moves after the pulley gives way, so ‘yielded’ means it stopped resisting.');
insert into public.mr_questions(id,subject,skill,difficulty) values('98010000-0000-0000-0000-000000000013','Mathematics','Arithmetic','foundation');
insert into public.mr_question_versions(id,question_id,version,stem,options,provenance) values('98020000-0000-0000-0000-000000000013','98010000-0000-0000-0000-000000000013',1,'A library shelf has 7 rows of 18 books. Eight books are borrowed. How many books are left?','[{"id":"A","text":"118"},{"id":"B","text":"126"},{"id":"C","text":"134"},{"id":"D","text":"110"}]','Original MyRank school-route skills practice. Independent editorial review pending.');
insert into myrank_private.answer_keys(question_version_id,correct_answer,explanation) values('98020000-0000-0000-0000-000000000013','A','Seven groups of 18 make 126. Subtracting eight gives 118.');
insert into public.mr_questions(id,subject,skill,difficulty) values('98010000-0000-0000-0000-000000000014','Mathematics','Measures','foundation');
insert into public.mr_question_versions(id,question_id,version,stem,options,provenance) values('98020000-0000-0000-0000-000000000014','98010000-0000-0000-0000-000000000014',1,'A train leaves at 09:47. The journey takes 38 minutes. At what time does it arrive?','[{"id":"A","text":"10:15"},{"id":"B","text":"10:35"},{"id":"C","text":"10:25"},{"id":"D","text":"09:85"}]','Original MyRank school-route skills practice. Independent editorial review pending.');
insert into myrank_private.answer_keys(question_version_id,correct_answer,explanation) values('98020000-0000-0000-0000-000000000014','C','The first 13 minutes take the time to 10:00. The remaining 25 minutes take it to 10:25.');
insert into public.mr_questions(id,subject,skill,difficulty) values('98010000-0000-0000-0000-000000000015','Mathematics','Fractions','foundation');
insert into public.mr_question_versions(id,question_id,version,stem,options,provenance) values('98020000-0000-0000-0000-000000000015','98010000-0000-0000-0000-000000000015',1,'A bag has 36 counters. Three quarters of them are blue. How many counters are not blue?','[{"id":"A","text":"12"},{"id":"B","text":"9"},{"id":"C","text":"24"},{"id":"D","text":"27"}]','Original MyRank school-route skills practice. Independent editorial review pending.');
insert into myrank_private.answer_keys(question_version_id,correct_answer,explanation) values('98020000-0000-0000-0000-000000000015','B','A quarter of the counters are not blue. 36 divided by 4 is 9.');
insert into public.mr_questions(id,subject,skill,difficulty) values('98010000-0000-0000-0000-000000000016','Mathematics','Measures','foundation');
insert into public.mr_question_versions(id,question_id,version,stem,options,provenance) values('98020000-0000-0000-0000-000000000016','98010000-0000-0000-0000-000000000016',1,'A garden path is 4 m long. How many lengths of 50 cm make the full path?','[{"id":"A","text":"2"},{"id":"B","text":"4"},{"id":"C","text":"6"},{"id":"D","text":"8"}]','Original MyRank school-route skills practice. Independent editorial review pending.');
insert into myrank_private.answer_keys(question_version_id,correct_answer,explanation) values('98020000-0000-0000-0000-000000000016','D','Four metres is 400 cm. Dividing 400 by 50 gives 8.');
insert into public.mr_questions(id,subject,skill,difficulty) values('98010000-0000-0000-0000-000000000017','Mathematics','Arithmetic','foundation');
insert into public.mr_question_versions(id,question_id,version,stem,options,provenance) values('98020000-0000-0000-0000-000000000017','98010000-0000-0000-0000-000000000017',1,'A shop sells packs containing 6 pencils. If a teacher needs 43 pencils, what is the smallest number of packs to buy?','[{"id":"A","text":"7"},{"id":"B","text":"6"},{"id":"C","text":"8"},{"id":"D","text":"9"}]','Original MyRank school-route skills practice. Independent editorial review pending.');
insert into myrank_private.answer_keys(question_version_id,correct_answer,explanation) values('98020000-0000-0000-0000-000000000017','C','Seven packs contain 42 pencils, one too few. Eight packs contain 48, which is enough.');
insert into public.mr_questions(id,subject,skill,difficulty) values('98010000-0000-0000-0000-000000000018','Mathematics','Fractions','foundation');
insert into public.mr_question_versions(id,question_id,version,stem,options,provenance) values('98020000-0000-0000-0000-000000000018','98010000-0000-0000-0000-000000000018',1,'Which fraction is equivalent to 3/5?','[{"id":"A","text":"6/10"},{"id":"B","text":"9/10"},{"id":"C","text":"4/6"},{"id":"D","text":"3/10"}]','Original MyRank school-route skills practice. Independent editorial review pending.');
insert into myrank_private.answer_keys(question_version_id,correct_answer,explanation) values('98020000-0000-0000-0000-000000000018','A','Multiplying both the numerator and denominator by two gives 6/10 without changing the value.');
insert into public.mr_questions(id,subject,skill,difficulty) values('98010000-0000-0000-0000-000000000019','English','Spelling','foundation');
insert into public.mr_question_versions(id,question_id,version,stem,options,provenance) values('98020000-0000-0000-0000-000000000019','98010000-0000-0000-0000-000000000019',1,'Which sentence contains a spelling error?','[{"id":"A","text":"The bell rang before lunch."},{"id":"B","text":"We walked across the bridge."},{"id":"C","text":"I rembered to take a coat."},{"id":"D","text":"She asked for a pencil."}]','Original MyRank school-route skills practice. Independent editorial review pending.');
insert into myrank_private.answer_keys(question_version_id,correct_answer,explanation) values('98020000-0000-0000-0000-000000000019','C','‘Rembered’ is missing a syllable. The correct spelling is ‘remembered’.');
insert into public.mr_questions(id,subject,skill,difficulty) values('98010000-0000-0000-0000-000000000020','English','Punctuation','foundation');
insert into public.mr_question_versions(id,question_id,version,stem,options,provenance) values('98020000-0000-0000-0000-000000000020','98010000-0000-0000-0000-000000000020',1,'Which sentence uses commas correctly in a list?','[{"id":"A","text":"We packed fruit bread, and cheese."},{"id":"B","text":"We packed fruit, bread and cheese."},{"id":"C","text":"We packed, fruit bread and cheese."},{"id":"D","text":"We packed fruit bread and, cheese."}]','Original MyRank school-route skills practice. Independent editorial review pending.');
insert into myrank_private.answer_keys(question_version_id,correct_answer,explanation) values('98020000-0000-0000-0000-000000000020','B','A comma separates the first two items, fruit and bread. ‘And’ joins the last item, cheese.');
insert into public.mr_questions(id,subject,skill,difficulty) values('98010000-0000-0000-0000-000000000021','English','Reading comprehension','foundation');
insert into public.mr_question_versions(id,question_id,version,stem,options,provenance) values('98020000-0000-0000-0000-000000000021','98010000-0000-0000-0000-000000000021',1,'Read: ‘The community garden opens at ten on Saturdays. Visitors can borrow tools by the entrance, but they must bring their own gloves.’ What must visitors bring?','[{"id":"A","text":"Their own tools"},{"id":"B","text":"Their own seeds"},{"id":"C","text":"Their own bags"},{"id":"D","text":"Their own gloves"}]','Original MyRank school-route skills practice. Independent editorial review pending.');
insert into myrank_private.answer_keys(question_version_id,correct_answer,explanation) values('98020000-0000-0000-0000-000000000021','D','The last part says that visitors must bring their own gloves.');
insert into public.mr_questions(id,subject,skill,difficulty) values('98010000-0000-0000-0000-000000000022','English','Inference','foundation');
insert into public.mr_question_versions(id,question_id,version,stem,options,provenance) values('98020000-0000-0000-0000-000000000022','98010000-0000-0000-0000-000000000022',1,'Read: ‘Rowan zipped the map inside his coat before stepping out. By the time he reached the bend, water dripped from his sleeves.’ Why was the map probably inside his coat?','[{"id":"A","text":"To keep it dry"},{"id":"B","text":"To make the coat warmer"},{"id":"C","text":"To give it away at the bend"},{"id":"D","text":"To remember the name of the road"}]','Original MyRank school-route skills practice. Independent editorial review pending.');
insert into myrank_private.answer_keys(question_version_id,correct_answer,explanation) values('98020000-0000-0000-0000-000000000022','A','Water dripping from his sleeves suggests wet conditions. Keeping the map inside the coat helps protect it.');
insert into public.mr_questions(id,subject,skill,difficulty) values('98010000-0000-0000-0000-000000000023','English','Spelling','foundation');
insert into public.mr_question_versions(id,question_id,version,stem,options,provenance) values('98020000-0000-0000-0000-000000000023','98010000-0000-0000-0000-000000000023',1,'Which word correctly completes the sentence? ‘Please put the books over ___.’','[{"id":"A","text":"their"},{"id":"B","text":"they’re"},{"id":"C","text":"there"},{"id":"D","text":"thear"}]','Original MyRank school-route skills practice. Independent editorial review pending.');
insert into myrank_private.answer_keys(question_version_id,correct_answer,explanation) values('98020000-0000-0000-0000-000000000023','C','‘There’ points to a place. ‘Their’ shows possession, and ‘they’re’ means ‘they are’.');
insert into public.mr_questions(id,subject,skill,difficulty) values('98010000-0000-0000-0000-000000000024','English','Punctuation','foundation');
insert into public.mr_question_versions(id,question_id,version,stem,options,provenance) values('98020000-0000-0000-0000-000000000024','98010000-0000-0000-0000-000000000024',1,'Which sentence shows that the helmet belongs to one cyclist?','[{"id":"A","text":"The cyclists helmet glinted."},{"id":"B","text":"The cyclist’s helmet glinted."},{"id":"C","text":"The cyclists’ helmet glinted."},{"id":"D","text":"The helmet’s cyclist glinted."}]','Original MyRank school-route skills practice. Independent editorial review pending.');
insert into myrank_private.answer_keys(question_version_id,correct_answer,explanation) values('98020000-0000-0000-0000-000000000024','B','The apostrophe before the s in ‘cyclist’s’ shows possession by one cyclist.');
insert into public.mr_papers(id,title,subject,description,duration_minutes) values('98030000-0000-0000-0000-000000000001','CSSE skills practice · Maths','Mathematics','Original short skills practice.',12);
insert into myrank_private.school_practice_papers(route_id,paper_id) values('csse','98030000-0000-0000-0000-000000000001');
insert into public.mr_paper_items(paper_id,position,question_version_id) values ('98030000-0000-0000-0000-000000000001',1,'98020000-0000-0000-0000-000000000001'),('98030000-0000-0000-0000-000000000001',2,'98020000-0000-0000-0000-000000000002'),('98030000-0000-0000-0000-000000000001',3,'98020000-0000-0000-0000-000000000003'),('98030000-0000-0000-0000-000000000001',4,'98020000-0000-0000-0000-000000000004'),('98030000-0000-0000-0000-000000000001',5,'98020000-0000-0000-0000-000000000005'),('98030000-0000-0000-0000-000000000001',6,'98020000-0000-0000-0000-000000000006');
insert into public.mr_papers(id,title,subject,description,duration_minutes) values('98030000-0000-0000-0000-000000000002','CSSE skills practice · English','English','Original short skills practice.',12);
insert into myrank_private.school_practice_papers(route_id,paper_id) values('csse','98030000-0000-0000-0000-000000000002');
insert into public.mr_paper_items(paper_id,position,question_version_id) values ('98030000-0000-0000-0000-000000000002',1,'98020000-0000-0000-0000-000000000007'),('98030000-0000-0000-0000-000000000002',2,'98020000-0000-0000-0000-000000000008'),('98030000-0000-0000-0000-000000000002',3,'98020000-0000-0000-0000-000000000009'),('98030000-0000-0000-0000-000000000002',4,'98020000-0000-0000-0000-000000000010'),('98030000-0000-0000-0000-000000000002',5,'98020000-0000-0000-0000-000000000011'),('98030000-0000-0000-0000-000000000002',6,'98020000-0000-0000-0000-000000000012');
insert into public.mr_papers(id,title,subject,description,duration_minutes) values('98030000-0000-0000-0000-000000000003','SEAG skills practice · Maths','Mathematics','Original short skills practice.',12);
insert into myrank_private.school_practice_papers(route_id,paper_id) values('seag','98030000-0000-0000-0000-000000000003');
insert into public.mr_paper_items(paper_id,position,question_version_id) values ('98030000-0000-0000-0000-000000000003',1,'98020000-0000-0000-0000-000000000013'),('98030000-0000-0000-0000-000000000003',2,'98020000-0000-0000-0000-000000000014'),('98030000-0000-0000-0000-000000000003',3,'98020000-0000-0000-0000-000000000015'),('98030000-0000-0000-0000-000000000003',4,'98020000-0000-0000-0000-000000000016'),('98030000-0000-0000-0000-000000000003',5,'98020000-0000-0000-0000-000000000017'),('98030000-0000-0000-0000-000000000003',6,'98020000-0000-0000-0000-000000000018');
insert into public.mr_papers(id,title,subject,description,duration_minutes) values('98030000-0000-0000-0000-000000000004','SEAG skills practice · English','English','Original short skills practice.',12);
insert into myrank_private.school_practice_papers(route_id,paper_id) values('seag','98030000-0000-0000-0000-000000000004');
insert into public.mr_paper_items(paper_id,position,question_version_id) values ('98030000-0000-0000-0000-000000000004',1,'98020000-0000-0000-0000-000000000019'),('98030000-0000-0000-0000-000000000004',2,'98020000-0000-0000-0000-000000000020'),('98030000-0000-0000-0000-000000000004',3,'98020000-0000-0000-0000-000000000021'),('98030000-0000-0000-0000-000000000004',4,'98020000-0000-0000-0000-000000000022'),('98030000-0000-0000-0000-000000000004',5,'98020000-0000-0000-0000-000000000023'),('98030000-0000-0000-0000-000000000004',6,'98020000-0000-0000-0000-000000000024');

create function public.list_school_practice_packs()
returns jsonb language plpgsql stable security definer set search_path='' as $$
begin
  perform myrank_private.require_role(array['admin','editor']);
  return (select coalesce(jsonb_agg(jsonb_build_object(
    'id',p.id,'title',p.title,'status',p.status,'items',items.records,
    'ready',items.has_content and items.all_reviewed and not p.is_sample
  ) order by p.title),'[]'::jsonb)
  from myrank_private.school_practice_papers link
  join public.mr_papers p on p.id=link.paper_id
  cross join lateral (
    select count(*)>0 has_content,bool_and(v.status='published' and v.approved_by is not null and not v.is_sample) all_reviewed,
      coalesce(jsonb_agg(jsonb_build_object('id',v.id,'status',v.status,'skill',q.skill)
        order by i.position),'[]'::jsonb) records
    from public.mr_paper_items i join public.mr_question_versions original on original.id=i.question_version_id
    join public.mr_questions q on q.id=original.question_id
    cross join lateral (
      select id,status,approved_by,is_sample from public.mr_question_versions
      where question_id=q.id and not is_sample order by version desc limit 1
    ) v where i.paper_id=p.id
  ) items);
end;
$$;

create function public.publish_school_practice_pack(p_paper_id uuid)
returns jsonb language plpgsql security definer set search_path='' as $$
declare v_versions uuid[]; v_positions integer[]; v_index integer;
begin
  perform myrank_private.require_role(array['admin','editor']);
  perform 1 from public.mr_papers p
    join myrank_private.school_practice_papers link on link.paper_id=p.id
    where p.id=p_paper_id and p.status='draft' and not p.is_sample for update of p;
  if not found then raise exception 'This school practice pack is unavailable for publication.'; end if;
  select array_agg(v.id order by i.position),array_agg(i.position order by i.position)
    into v_versions,v_positions
    from public.mr_paper_items i join public.mr_question_versions original on original.id=i.question_version_id
    cross join lateral (
      select id,status,approved_by from public.mr_question_versions
      where question_id=original.question_id and not is_sample order by version desc limit 1 for share
    ) v where i.paper_id=p_paper_id and v.status='published' and v.approved_by is not null;
  if v_versions is null or cardinality(v_versions)<>(select count(*) from public.mr_paper_items where paper_id=p_paper_id) then
    raise exception 'Every question in the pack needs a published exact version and human approval.';
  end if;
  for v_index in 1..cardinality(v_versions) loop
    update public.mr_paper_items set question_version_id=v_versions[v_index]
      where paper_id=p_paper_id and position=v_positions[v_index];
  end loop;
  update public.mr_papers set status='published' where id=p_paper_id;
  perform myrank_private.audit('school_practice.published',p_paper_id,null);
  return jsonb_build_object('published',true);
end;
$$;

revoke all on function public.list_school_practice_packs(),public.publish_school_practice_pack(uuid)
 from public,anon,authenticated;
grant execute on function public.list_school_practice_packs(),public.publish_school_practice_pack(uuid) to authenticated;

notify pgrst,'reload schema';
commit;
