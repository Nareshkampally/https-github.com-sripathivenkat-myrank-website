begin;

create table myrank_private.school_routes (
  id text primary key,
  title text not null,
  source_url text not null,
  reference_intake integer not null,
  required_sections text[] not null,
  practice_skills text[] not null,
  format_note text not null
);
insert into myrank_private.school_routes values
 ('csse','Essex CSSE','https://csse.org.uk/examination/',2027,
  array['Mathematics','English comprehension','Continuous writing'],
  array['Fractions','Ratio','Percentages','Arithmetic','Inference','Vocabulary context','Punctuation','Reading comprehension'],
  'English comprehension and continuous writing, plus a separate maths paper. Short activities cover individual skills.'),
 ('seag','Northern Ireland SEAG','https://seagni.co.uk/guidance/assessment-guide',2027,
  array['Paper 1 literacy','Paper 1 mathematics','Paper 2 literacy','Paper 2 mathematics'],
  array['Arithmetic','Fractions','Measures','Inference','Punctuation','Spelling','Reading comprehension'],
  'Two papers with maths and English or Gaeilge, including free-response questions. The first MyRank activities use English.');

create table myrank_private.schools (
  id text primary key,
  name text not null,
  nation text not null,
  area text not null,
  town text not null,
  postcode text not null,
  admissions_route text not null,
  source_url text not null,
  learning_route text references myrank_private.school_routes(id),
  age_11_test boolean not null
);

-- Seed from the verified 229-school research index. No exam content is imported.
insert into myrank_private.schools(id,name,nation,area,town,postcode,admissions_route,source_url,learning_route,age_11_test) values
 ('b1a105bc2d2283e25a3c', 'Queen Elizabeth''s School, Barnet', 'England', 'Barnet', 'Barnet', 'EN5 4DQ', 'Queen Elizabeth''s School Barnet entrance test', 'https://www.qebarnet.co.uk/admissions-information/', null, true),
 ('7364827b756cc8a45ba3', 'St Michael''s Catholic Grammar School', 'England', 'Barnet', 'North Finchley', 'N12 7NJ', 'St Michael''s Catholic Grammar entrance test', 'https://www.st-michaels.barnet.sch.uk/home/admissions/entrance-exams-familiarisation-papers/', null, true),
 ('c0d0767b2c74ebbced7d', 'The Henrietta Barnett School', 'England', 'Barnet', 'Hampstead Garden Suburb', 'NW11 7BN', 'Henrietta Barnett entrance test', 'https://www.hbschool.org.uk/admissions/', null, true),
 ('b0718823ae4eb55bb6a2', 'Beths Grammar School', 'England', 'Bexley', 'Bexley', 'DA5 1NE', 'Bexley Selection Test', 'https://www.questassessments.com/parent-guidance-consortium/bexley-selection-test', null, true),
 ('12d38d745cc87b9ec77f', 'Bexley Grammar School', 'England', 'Bexley', 'Welling', 'DA16 2BL', 'Bexley Selection Test', 'https://www.questassessments.com/parent-guidance-consortium/bexley-selection-test', null, true),
 ('cc80adb4a54f0cc08221', 'Chislehurst and Sidcup Grammar School', 'England', 'Bexley', 'Sidcup', 'DA15 9AG', 'Bexley Selection Test', 'https://www.questassessments.com/parent-guidance-consortium/bexley-selection-test', null, true),
 ('ebc48c88858a09caaf2c', 'Townley Grammar School', 'England', 'Bexley', 'Bexleyheath', 'DA6 7AB', 'Bexley Selection Test', 'https://www.questassessments.com/parent-guidance-consortium/bexley-selection-test', null, true),
 ('f89b4fc04d6f473db602', 'Bishop Vesey''s Grammar School', 'England', 'Birmingham', 'Sutton Coldfield', 'B74 2NH', 'West Midlands Grammar Schools 11+', 'https://westmidlandsgrammarschools.co.uk/', null, true),
 ('dbe4f249158c994d4b35', 'King Edward VI Aston School', 'England', 'Birmingham', 'Birmingham', 'B6 6DJ', 'West Midlands Grammar Schools 11+', 'https://westmidlandsgrammarschools.co.uk/', null, true),
 ('439c4fe5922505364338', 'King Edward VI Camp Hill School for Boys', 'England', 'Birmingham', 'Birmingham', 'B14 7QJ', 'West Midlands Grammar Schools 11+', 'https://westmidlandsgrammarschools.co.uk/', null, true),
 ('fe76be44ec35507ff1cd', 'King Edward VI Camp Hill School for Girls', 'England', 'Birmingham', 'Birmingham', 'B14 7QJ', 'West Midlands Grammar Schools 11+', 'https://westmidlandsgrammarschools.co.uk/', null, true),
 ('5e4223b0f25f00a63b7f', 'King Edward VI Five Ways School', 'England', 'Birmingham', 'Birmingham', 'B32 4BT', 'West Midlands Grammar Schools 11+', 'https://westmidlandsgrammarschools.co.uk/', null, true),
 ('e75b4c6a1c6c02daa967', 'King Edward VI Handsworth Grammar School for Boys', 'England', 'Birmingham', 'Birmingham', 'B21 9ET', 'West Midlands Grammar Schools 11+', 'https://westmidlandsgrammarschools.co.uk/', null, true),
 ('2e35125ebc77db205f01', 'King Edward VI Handsworth School', 'England', 'Birmingham', 'Birmingham', 'B21 9AR', 'West Midlands Grammar Schools 11+', 'https://westmidlandsgrammarschools.co.uk/', null, true),
 ('005383649d3d6cf6b2d2', 'Sutton Coldfield Grammar School for Girls', 'England', 'Birmingham', 'Sutton Coldfield', 'B73 5PT', 'West Midlands Grammar Schools 11+', 'https://westmidlandsgrammarschools.co.uk/', null, true),
 ('3c967ca0635f6d0d6b3e', 'Bournemouth School', 'England', 'Bournemouth, Christchurch and Poole', 'Bournemouth', 'BH8 9PY', 'Dorset Consortium 11+', 'https://wearebsg.uk/school-information/admissions/', null, true),
 ('08053b1448174edfb685', 'Bournemouth School for Girls', 'England', 'Bournemouth, Christchurch and Poole', 'Bournemouth', 'BH8 9UJ', 'Dorset Consortium 11+', 'https://wearebsg.uk/school-information/admissions/', null, true),
 ('8b25c48e1c0310844037', 'Parkstone Grammar School', 'England', 'Bournemouth, Christchurch and Poole', 'Poole', 'BH17 7EP', 'Dorset Consortium 11+', 'https://wearebsg.uk/school-information/admissions/', null, true),
 ('ca073c479bda9f154207', 'Poole Grammar School', 'England', 'Bournemouth, Christchurch and Poole', 'Poole', 'BH17 9JU', 'Dorset Consortium 11+', 'https://wearebsg.uk/school-information/admissions/', null, true),
 ('8435482b5564c39cc948', 'Newstead Wood School', 'England', 'Bromley', 'Orpington', 'BR6 9SA', 'Newstead Wood School entrance test', 'https://www.newsteadwood.co.uk/school-life/parents-association/familiarisation-tests', null, true),
 ('dad497bbccbf47857310', 'St Olave''s and St Saviour''s Grammar School', 'England', 'Bromley', 'Orpington', 'BR6 9SH', 'St Olave''s two-stage test', 'https://www.saintolaves.net/', null, true),
 ('678c34c9ea0ef8d46237', 'Aylesbury Grammar School', 'England', 'Buckinghamshire', 'Aylesbury', 'HP21 7RP', 'Buckinghamshire Secondary Transfer Test', 'https://www.buckinghamshire.gov.uk/schools-libraries-and-parks/school-admissions-and-appeals/guides-and-policies/guide-to-grammar-schools-and-the-secondary-school-transfer-test-11-plus/secondary-transfer-testing-process/', null, true),
 ('bbc3840887a4424b8622', 'Aylesbury High School', 'England', 'Buckinghamshire', 'Aylesbury', 'HP21 7SX', 'Buckinghamshire Secondary Transfer Test', 'https://www.buckinghamshire.gov.uk/schools-libraries-and-parks/school-admissions-and-appeals/guides-and-policies/guide-to-grammar-schools-and-the-secondary-school-transfer-test-11-plus/secondary-transfer-testing-process/', null, true),
 ('458fff7c254aba879aff', 'Beaconsfield High School', 'England', 'Buckinghamshire', 'Beaconsfield', 'HP9 1RR', 'Buckinghamshire Secondary Transfer Test', 'https://www.buckinghamshire.gov.uk/schools-libraries-and-parks/school-admissions-and-appeals/guides-and-policies/guide-to-grammar-schools-and-the-secondary-school-transfer-test-11-plus/secondary-transfer-testing-process/', null, true),
 ('873ddeaf5a3b0d07cb56', 'Burnham Grammar School', 'England', 'Buckinghamshire', 'Burnham', 'SL1 7HG', 'Buckinghamshire Secondary Transfer Test', 'https://www.buckinghamshire.gov.uk/schools-libraries-and-parks/school-admissions-and-appeals/guides-and-policies/guide-to-grammar-schools-and-the-secondary-school-transfer-test-11-plus/secondary-transfer-testing-process/', null, true),
 ('e299eec83da1f5b7a1a1', 'Chesham Grammar School', 'England', 'Buckinghamshire', 'Chesham', 'HP5 1BA', 'Buckinghamshire Secondary Transfer Test', 'https://www.buckinghamshire.gov.uk/schools-libraries-and-parks/school-admissions-and-appeals/guides-and-policies/guide-to-grammar-schools-and-the-secondary-school-transfer-test-11-plus/secondary-transfer-testing-process/', null, true),
 ('7606addc5ca4db55c1f7', 'Dr Challoner''s Grammar School', 'England', 'Buckinghamshire', 'Amersham', 'HP6 5HA', 'Buckinghamshire Secondary Transfer Test', 'https://www.buckinghamshire.gov.uk/schools-libraries-and-parks/school-admissions-and-appeals/guides-and-policies/guide-to-grammar-schools-and-the-secondary-school-transfer-test-11-plus/secondary-transfer-testing-process/', null, true),
 ('237564e56e86610d6dd7', 'Dr Challoner''s High School', 'England', 'Buckinghamshire', 'Amersham', 'HP7 9QB', 'Buckinghamshire Secondary Transfer Test', 'https://www.buckinghamshire.gov.uk/schools-libraries-and-parks/school-admissions-and-appeals/guides-and-policies/guide-to-grammar-schools-and-the-secondary-school-transfer-test-11-plus/secondary-transfer-testing-process/', null, true),
 ('03bd7f8217f2a5156a9a', 'John Hampden Grammar School', 'England', 'Buckinghamshire', 'High Wycombe', 'HP11 1SZ', 'Buckinghamshire Secondary Transfer Test', 'https://www.buckinghamshire.gov.uk/schools-libraries-and-parks/school-admissions-and-appeals/guides-and-policies/guide-to-grammar-schools-and-the-secondary-school-transfer-test-11-plus/secondary-transfer-testing-process/', null, true),
 ('f4cbdde8ca5008d4cbab', 'Royal Latin School', 'England', 'Buckinghamshire', 'Buckingham', 'MK18 1AX', 'Buckinghamshire Secondary Transfer Test', 'https://www.buckinghamshire.gov.uk/schools-libraries-and-parks/school-admissions-and-appeals/guides-and-policies/guide-to-grammar-schools-and-the-secondary-school-transfer-test-11-plus/secondary-transfer-testing-process/', null, true),
 ('522b1a1db55695846ad1', 'Sir Henry Floyd Grammar School', 'England', 'Buckinghamshire', 'Aylesbury', 'HP21 8PE', 'Buckinghamshire Secondary Transfer Test', 'https://www.buckinghamshire.gov.uk/schools-libraries-and-parks/school-admissions-and-appeals/guides-and-policies/guide-to-grammar-schools-and-the-secondary-school-transfer-test-11-plus/secondary-transfer-testing-process/', null, true),
 ('afd96815664beb6379b1', 'Sir William Borlase''s Grammar School', 'England', 'Buckinghamshire', 'Marlow', 'SL7 2BR', 'Buckinghamshire Secondary Transfer Test', 'https://www.buckinghamshire.gov.uk/schools-libraries-and-parks/school-admissions-and-appeals/guides-and-policies/guide-to-grammar-schools-and-the-secondary-school-transfer-test-11-plus/secondary-transfer-testing-process/', null, true),
 ('9a5214d5dceeb6f348f6', 'The Royal Grammar School, High Wycombe', 'England', 'Buckinghamshire', 'High Wycombe', 'HP13 6QT', 'Buckinghamshire Secondary Transfer Test', 'https://www.buckinghamshire.gov.uk/schools-libraries-and-parks/school-admissions-and-appeals/guides-and-policies/guide-to-grammar-schools-and-the-secondary-school-transfer-test-11-plus/secondary-transfer-testing-process/', null, true),
 ('6f9e0bbac90540cb10ee', 'Wycombe High School', 'England', 'Buckinghamshire', 'High Wycombe', 'HP11 1TB', 'Buckinghamshire Secondary Transfer Test', 'https://www.buckinghamshire.gov.uk/schools-libraries-and-parks/school-admissions-and-appeals/guides-and-policies/guide-to-grammar-schools-and-the-secondary-school-transfer-test-11-plus/secondary-transfer-testing-process/', null, true),
 ('4cb7adee09d80b4a1779', 'The Crossley Heath School', 'England', 'Calderdale', 'Halifax', 'HX3 0HG', 'Halifax Grammar Schools joint assessment', 'https://www.crossleyheath.org.uk/school-information/admissions', null, true),
 ('0293503efbe14d20bdef', 'The North Halifax Grammar School', 'England', 'Calderdale', 'Halifax', 'HX2 9SU', 'Halifax Grammar Schools joint assessment', 'https://www.crossleyheath.org.uk/school-information/admissions', null, true),
 ('2d5aeb660afca3a7151d', 'Colyton Grammar School', 'England', 'Devon', 'Colyton', 'EX24 6HN', 'Colyton Grammar School entrance test', 'https://questassessments.com/parent-guidance-consortium/colyton-11-plus', null, true),
 ('a08af5491335aded1ac3', 'The Latymer School', 'England', 'Enfield', 'Edmonton', 'N9 9TN', 'The Latymer School entrance test', 'https://www.latymer.co.uk/north-london-grammar-school-admissions/year-7/sample-papers', null, true),
 ('2aacafe4d3eebb9e173c', 'Chelmsford County High School for Girls', 'England', 'Essex', 'Chelmsford', 'CM1 1RW', 'Chelmsford County High School for Girls entrance test', 'https://grammarschoolhub.co.uk/schools/chelmsford-county-high-school-for-girls/', null, true),
 ('74bd96504b9ec4c7bfd0', 'Colchester County High School for Girls', 'England', 'Essex', 'Colchester', 'CO3 3US', 'Essex CSSE 11+', 'https://csse.org.uk/practice-material/', 'csse', true),
 ('cfa737dcb60d7ceb5b47', 'Colchester Royal Grammar School', 'England', 'Essex', 'Colchester', 'CO3 3ND', 'Essex CSSE 11+', 'https://csse.org.uk/practice-material/', 'csse', true),
 ('7a91b71f4d3eccb8bbf0', 'King Edward VI Grammar School, Chelmsford', 'England', 'Essex', 'Chelmsford', 'CM1 3SX', 'Essex CSSE 11+', 'https://csse.org.uk/practice-material/', 'csse', true),
 ('e5ba55c5497b65f05c3a', 'Denmark Road High School', 'England', 'Gloucestershire', 'Gloucester', 'GL1 3JN', 'Gloucestershire Grammar Schools entrance test', 'https://www.gloucestershire.gov.uk/education-and-learning/school-admissions/grammar-schools/', null, true),
 ('22b9b8a3babb08a7f709', 'Marling School', 'England', 'Gloucestershire', 'Stroud', 'GL5 4HE', 'Gloucestershire Grammar Schools entrance test', 'https://www.gloucestershire.gov.uk/education-and-learning/school-admissions/grammar-schools/', null, true),
 ('4d8d150b9603d63c29a4', 'Pate''s Grammar School', 'England', 'Gloucestershire', 'Cheltenham', 'GL51 0HG', 'Gloucestershire Grammar Schools entrance test', 'https://www.gloucestershire.gov.uk/education-and-learning/school-admissions/grammar-schools/', null, true),
 ('11a586ad4ae718321e82', 'Ribston Hall High School', 'England', 'Gloucestershire', 'Gloucester', 'GL1 5LE', 'Gloucestershire Grammar Schools entrance test', 'https://www.gloucestershire.gov.uk/education-and-learning/school-admissions/grammar-schools/', null, true),
 ('5313a23176f2b06c6615', 'Sir Thomas Rich''s School', 'England', 'Gloucestershire', 'Gloucester', 'GL2 0LF', 'Gloucestershire Grammar Schools entrance test', 'https://www.gloucestershire.gov.uk/education-and-learning/school-admissions/grammar-schools/', null, true),
 ('f3bcbb8e1a061e1311c3', 'Stroud High School', 'England', 'Gloucestershire', 'Stroud', 'GL5 4HF', 'Gloucestershire Grammar Schools entrance test', 'https://www.gloucestershire.gov.uk/education-and-learning/school-admissions/grammar-schools/', null, true),
 ('d1cdbb0d3de07932496f', 'The Crypt School', 'England', 'Gloucestershire', 'Gloucester', 'GL2 5AE', 'Gloucestershire Grammar Schools entrance test', 'https://www.gloucestershire.gov.uk/education-and-learning/school-admissions/grammar-schools/', null, true),
 ('5eddddee8fb2c3eec54a', 'Barton Court Grammar School', 'England', 'Kent', 'Canterbury', 'CT1 1PH', 'Kent Test', 'https://www.kent.gov.uk/education-and-children/schools/school-places/kent-test/prepare-for-the-kent-test', null, true),
 ('4f9eade41ac1cc5bf94a', 'Borden Grammar School', 'England', 'Kent', 'Sittingbourne', 'ME10 4DB', 'Kent Test', 'https://www.kent.gov.uk/education-and-children/schools/school-places/kent-test/prepare-for-the-kent-test', null, true),
 ('b883533275fb5ceb2dcc', 'Chatham & Clarendon Grammar School', 'England', 'Kent', 'Ramsgate', 'CT11 7PS', 'Kent Test', 'https://www.kent.gov.uk/education-and-children/schools/school-places/kent-test/prepare-for-the-kent-test', null, true),
 ('bcaaac8450c276d37c03', 'Cranbrook School', 'England', 'Kent', 'Cranbrook', 'TN17 3JD', 'Kent Test', 'https://www.kent.gov.uk/education-and-children/schools/school-places/kent-test/prepare-for-the-kent-test', null, true),
 ('b598271067d7552f804a', 'Dane Court Grammar School', 'England', 'Kent', 'Broadstairs', 'CT10 2RT', 'Kent Test', 'https://www.kent.gov.uk/education-and-children/schools/school-places/kent-test/prepare-for-the-kent-test', null, true),
 ('76ad4703eca07c1ae4c6', 'Dartford Grammar School', 'England', 'Kent', 'Dartford', 'DA1 2HW', 'Kent Test', 'https://www.kent.gov.uk/education-and-children/schools/school-places/kent-test/prepare-for-the-kent-test', null, true),
 ('fcdf3fb059fc79116a57', 'Dartford Grammar School for Girls', 'England', 'Kent', 'Dartford', 'DA1 2NT', 'Kent Test', 'https://www.kent.gov.uk/education-and-children/schools/school-places/kent-test/prepare-for-the-kent-test', null, true),
 ('924c84fa8971d3c6739f', 'Dover Grammar School for Boys', 'England', 'Kent', 'Dover', 'CT17 0DQ', 'Kent Test', 'https://www.kent.gov.uk/education-and-children/schools/school-places/kent-test/prepare-for-the-kent-test', null, true),
 ('7524c1b9e67b7ca5b9c8', 'Dover Grammar School for Girls', 'England', 'Kent', 'Dover', 'CT16 2PZ', 'Kent Test', 'https://www.kent.gov.uk/education-and-children/schools/school-places/kent-test/prepare-for-the-kent-test', null, true),
 ('dfb9bd153ad9d3bde7bb', 'Gravesend Grammar School', 'England', 'Kent', 'Gravesend', 'DA12 2PR', 'Kent Test', 'https://www.kent.gov.uk/education-and-children/schools/school-places/kent-test/prepare-for-the-kent-test', null, true),
 ('3fba2b83462cb09c0cf8', 'Highsted Grammar School', 'England', 'Kent', 'Sittingbourne', 'ME10 4PT', 'Kent Test', 'https://www.kent.gov.uk/education-and-children/schools/school-places/kent-test/prepare-for-the-kent-test', null, true),
 ('b271ba0763728615a502', 'Highworth Grammar School', 'England', 'Kent', 'Ashford', 'TN24 8UD', 'Kent Test', 'https://www.kent.gov.uk/education-and-children/schools/school-places/kent-test/prepare-for-the-kent-test', null, true),
 ('73975410b2e4bda9b557', 'Invicta Grammar School', 'England', 'Kent', 'Maidstone', 'ME14 5DS', 'Kent Test', 'https://www.kent.gov.uk/education-and-children/schools/school-places/kent-test/prepare-for-the-kent-test', null, true),
 ('b2983286b62e4e6fdae5', 'Maidstone Grammar School', 'England', 'Kent', 'Maidstone', 'ME15 7BT', 'Kent Test', 'https://www.kent.gov.uk/education-and-children/schools/school-places/kent-test/prepare-for-the-kent-test', null, true),
 ('a01436e79741d9815a09', 'Maidstone Grammar School for Girls', 'England', 'Kent', 'Maidstone', 'ME16 0SF', 'Kent Test', 'https://www.kent.gov.uk/education-and-children/schools/school-places/kent-test/prepare-for-the-kent-test', null, true),
 ('636c0929416778d79650', 'Mayfield Grammar School, Gravesend', 'England', 'Kent', 'Gravesend', 'DA11 0JE', 'Kent Test', 'https://www.kent.gov.uk/education-and-children/schools/school-places/kent-test/prepare-for-the-kent-test', null, true),
 ('5c575328c38b40bbe1b1', 'Oakwood Park Grammar School', 'England', 'Kent', 'Maidstone', 'ME16 8AH', 'Kent Test', 'https://www.kent.gov.uk/education-and-children/schools/school-places/kent-test/prepare-for-the-kent-test', null, true),
 ('4a69f3572f65ae3d8990', 'Queen Elizabeth''s Grammar School', 'England', 'Kent', 'Faversham', 'ME13 7BQ', 'Kent Test', 'https://www.kent.gov.uk/education-and-children/schools/school-places/kent-test/prepare-for-the-kent-test', null, true),
 ('c731f31a0a84a94fd469', 'Simon Langton Girls'' Grammar School', 'England', 'Kent', 'Canterbury', 'CT1 3EW', 'Kent Test', 'https://www.kent.gov.uk/education-and-children/schools/school-places/kent-test/prepare-for-the-kent-test', null, true),
 ('6899b67fb33aa488429a', 'Simon Langton Grammar School for Boys', 'England', 'Kent', 'Canterbury', 'CT4 7AS', 'Kent Test', 'https://www.kent.gov.uk/education-and-children/schools/school-places/kent-test/prepare-for-the-kent-test', null, true),
 ('cb1a5d1dd09aa232c290', 'Sir Roger Manwood''s School', 'England', 'Kent', 'Sandwich', 'CT13 9JX', 'Kent Test', 'https://www.kent.gov.uk/education-and-children/schools/school-places/kent-test/prepare-for-the-kent-test', null, true),
 ('25a6b8b92be4aa9f9178', 'The Folkestone School for Girls', 'England', 'Kent', 'Folkestone', 'CT20 3RB', 'Kent Test', 'https://www.kent.gov.uk/education-and-children/schools/school-places/kent-test/prepare-for-the-kent-test', null, true),
 ('aa29c6b85a6ebe7277b5', 'The Harvey Grammar School', 'England', 'Kent', 'Folkestone', 'CT19 5JY', 'Kent Test', 'https://www.kent.gov.uk/education-and-children/schools/school-places/kent-test/prepare-for-the-kent-test', null, true),
 ('dd5f3916e70e1d5ee4e1', 'The Judd School', 'England', 'Kent', 'Tonbridge', 'TN9 2PN', 'Kent Test', 'https://www.kent.gov.uk/education-and-children/schools/school-places/kent-test/prepare-for-the-kent-test', null, true),
 ('9d445601bb67f8af68fa', 'The Norton Knatchbull School', 'England', 'Kent', 'Ashford', 'TN24 0QJ', 'Kent Test', 'https://www.kent.gov.uk/education-and-children/schools/school-places/kent-test/prepare-for-the-kent-test', null, true),
 ('bf9af913958cc6d6306a', 'The Skinners'' School', 'England', 'Kent', 'Tunbridge Wells', 'TN4 9PG', 'Kent Test', 'https://www.kent.gov.uk/education-and-children/schools/school-places/kent-test/prepare-for-the-kent-test', null, true),
 ('f9d6146492732330b755', 'Tonbridge Grammar School', 'England', 'Kent', 'Tonbridge', 'TN9 2JR', 'Kent Test', 'https://www.kent.gov.uk/education-and-children/schools/school-places/kent-test/prepare-for-the-kent-test', null, true),
 ('0b5104f71e1b8c2e18d0', 'Tunbridge Wells Girls'' Grammar School', 'England', 'Kent', 'Tunbridge Wells', 'TN4 9UJ', 'Kent Test', 'https://www.kent.gov.uk/education-and-children/schools/school-places/kent-test/prepare-for-the-kent-test', null, true),
 ('2429bbbcc240512b0b25', 'Tunbridge Wells Grammar School for Boys', 'England', 'Kent', 'Tunbridge Wells', 'TN4 9XB', 'Kent Test', 'https://www.kent.gov.uk/education-and-children/schools/school-places/kent-test/prepare-for-the-kent-test', null, true),
 ('74ab1a3fcccb655fa9a9', 'Weald of Kent Grammar School', 'England', 'Kent', 'Tonbridge', 'TN9 2JP', 'Kent Test', 'https://www.kent.gov.uk/education-and-children/schools/school-places/kent-test/prepare-for-the-kent-test', null, true),
 ('c18571d553d03ace711a', 'Wilmington Grammar School for Boys', 'England', 'Kent', 'Wilmington', 'DA2 7DA', 'Kent Test', 'https://www.kent.gov.uk/education-and-children/schools/school-places/kent-test/prepare-for-the-kent-test', null, true),
 ('f834eb92744de1ccc363', 'Wilmington Grammar School for Girls', 'England', 'Kent', 'Wilmington', 'DA2 7BB', 'Kent Test', 'https://www.kent.gov.uk/education-and-children/schools/school-places/kent-test/prepare-for-the-kent-test', null, true),
 ('017854a9287d6b854541', 'The Tiffin Girls'' School', 'England', 'Kingston upon Thames', 'Kingston upon Thames', 'KT2 5PL', 'The Tiffin Girls'' School two-stage test', 'https://www.tiffingirls.org/admissions/year-7/', null, true),
 ('1fd4416bacb8542e2685', 'Tiffin School', 'England', 'Kingston upon Thames', 'Kingston upon Thames', 'KT2 6RL', 'Tiffin School two-stage test', 'https://www.tiffinschool.co.uk/wp-content/uploads/2025/05/Admission-FAQs-2026.pdf', null, true),
 ('3811fb68b64dd764b5ea', 'Heckmondwike Grammar School', 'England', 'Kirklees', 'Heckmondwike', 'WF16 0AH', 'Heckmondwike Grammar School entrance exam', 'https://www.heckgrammar.co.uk/admissions/entrance-exam/', null, true),
 ('1eae24fd2e5e5866af2e', 'Bacup and Rawtenstall Grammar School', 'England', 'Lancashire', 'Rossendale', 'BB4 7BJ', 'Bacup and Rawtenstall Grammar entrance test', 'https://grammarschoolhub.co.uk/schools/bacup-and-rawtenstall-grammar-school/', null, true),
 ('6f00a3f739342f6b8614', 'Clitheroe Royal Grammar School', 'England', 'Lancashire', 'Clitheroe', 'BB7 2DJ', 'Clitheroe Royal Grammar School entrance exam', 'https://crgs.org.uk/main-school-11-16/admissions/', null, true),
 ('dcc9b74896376f4051ba', 'Lancaster Girls'' Grammar School', 'England', 'Lancashire', 'Lancaster', 'LA1 1SF', 'Lancaster Girls'' Grammar School entrance test', 'https://www.lggs.org.uk/admissions/11-familiarisation', null, true),
 ('e46e0ccfaa76269e4d6c', 'Lancaster Royal Grammar School', 'England', 'Lancashire', 'Lancaster', 'LA1 3EF', 'Lancaster Royal Grammar School entrance test', 'https://www.lrgs.org.uk/join-the-school/admissions', null, true),
 ('dc5e0ce47d80b1fe7775', 'Boston High School', 'England', 'Lincolnshire', 'Boston', 'PE21 9PF', 'Lincolnshire Consortium 11+', 'https://www.kevigs.org/admissions/faqs/', null, true),
 ('8a12664e3c5388a7ece7', 'Bourne Grammar School', 'England', 'Lincolnshire', 'Bourne', 'PE10 9JE', 'Lincolnshire Consortium 11+', 'https://www.kevigs.org/admissions/faqs/', null, true),
 ('0fc764bf744a7a8d9cad', 'Caistor Grammar School', 'England', 'Lincolnshire', 'Caistor', 'LN7 6QJ', 'Caistor Grammar School entrance test', 'https://www.caistorgrammar.com/join-us/process/', null, true),
 ('7540a4d39e7f2acd3455', 'Carre''s Grammar School', 'England', 'Lincolnshire', 'Sleaford', 'NG34 7DD', 'Lincolnshire Consortium 11+', 'https://www.kevigs.org/admissions/faqs/', null, true),
 ('ff35caa6cd14d8f65c36', 'Kesteven and Grantham Girls'' School', 'England', 'Lincolnshire', 'Grantham', 'NG31 9AU', 'Lincolnshire Consortium 11+', 'https://www.kevigs.org/admissions/faqs/', null, true),
 ('d10d1732520a984b6a7c', 'Kesteven and Sleaford High School Selective Academy', 'England', 'Lincolnshire', 'Sleaford', 'NG34 7RS', 'Lincolnshire Consortium 11+', 'https://www.kevigs.org/admissions/faqs/', null, true),
 ('30f4ff190626bb72a1e1', 'King Edward VI Grammar School', 'England', 'Lincolnshire', 'Louth', 'LN11 9LL', 'Lincolnshire Consortium 11+', 'https://www.kevigs.org/admissions/faqs/', null, true),
 ('4c11c0228fce290861ac', 'Queen Elizabeth''s Grammar Alford - A Selective Academy', 'England', 'Lincolnshire', 'Alford', 'LN13 9HY', 'Lincolnshire Consortium 11+', 'https://www.kevigs.org/admissions/faqs/', null, true),
 ('1e55bc035552ed233372', 'Queen Elizabeth''s Grammar School, Horncastle', 'England', 'Lincolnshire', 'Horncastle', 'LN9 5AD', 'Lincolnshire Consortium 11+', 'https://www.kevigs.org/admissions/faqs/', null, true),
 ('0aa7aadba083456e8d53', 'Skegness Grammar School', 'England', 'Lincolnshire', 'Skegness', 'PE25 2QS', 'Lincolnshire Consortium 11+', 'https://www.kevigs.org/admissions/faqs/', null, true),
 ('142c99c16c4733758ded', 'Spalding Grammar School', 'England', 'Lincolnshire', 'Spalding', 'PE11 2XH', 'Lincolnshire Consortium 11+', 'https://www.kevigs.org/admissions/faqs/', null, true),
 ('8624974770113997fd6f', 'Spalding High School', 'England', 'Lincolnshire', 'Spalding', 'PE11 2PJ', 'Lincolnshire Consortium 11+', 'https://www.kevigs.org/admissions/faqs/', null, true),
 ('da426b597dc756209f2d', 'The Boston Grammar School', 'England', 'Lincolnshire', 'Boston', 'PE21 6JY', 'Lincolnshire Consortium 11+', 'https://www.kevigs.org/admissions/faqs/', null, true),
 ('5790e0bdcf4357d59f04', 'The King''s School, Grantham', 'England', 'Lincolnshire', 'Grantham', 'NG31 6RP', 'Lincolnshire Consortium 11+', 'https://www.kevigs.org/admissions/faqs/', null, true),
 ('5350f4144d6b0d62a48c', 'The Queen Elizabeth''s High School, Gainsborough', 'England', 'Lincolnshire', 'Gainsborough', 'DN21 2ST', 'Lincolnshire Consortium 11+', 'https://www.kevigs.org/admissions/faqs/', null, true),
 ('896719a9452b748f4142', 'The Blue Coat School', 'England', 'Liverpool', 'Liverpool', 'L15 9EE', 'The Blue Coat School Liverpool entrance test', 'https://www.bluecoatschoolliverpool.org.uk/page/?pid=58&title=Careers+Fair', null, true),
 ('fe92a5b5876dbe1b2fe2', 'Chatham Grammar', 'England', 'Medway', 'Chatham', 'ME5 7EH', 'Medway Test', 'https://www.medway.gov.uk/medwaytest', null, true),
 ('ac99cf8f1bffbc497afb', 'Fort Pitt Grammar School', 'England', 'Medway', 'Chatham', 'ME4 6TJ', 'Medway Test', 'https://www.medway.gov.uk/medwaytest', null, true),
 ('e509c4e3e21effa29c33', 'Holcombe Grammar School', 'England', 'Medway', 'Chatham', 'ME4 6JB', 'Medway Test', 'https://www.medway.gov.uk/medwaytest', null, true),
 ('daa9cc18cba418f9ac94', 'Rainham Mark Grammar School', 'England', 'Medway', 'Gillingham', 'ME8 7AJ', 'Medway Test', 'https://www.medway.gov.uk/medwaytest', null, true),
 ('b412edc641aa2a0f34ef', 'Sir Joseph Williamson''s Mathematical School', 'England', 'Medway', 'Rochester', 'ME1 3EL', 'Medway Test', 'https://www.medway.gov.uk/medwaytest', null, true),
 ('8174113fa3777642f835', 'The Rochester Grammar School', 'England', 'Medway', 'Rochester', 'ME1 3BY', 'Medway Test', 'https://www.medway.gov.uk/medwaytest', null, true),
 ('bdcc853e8098d9681fa1', 'Ermysted''s Grammar School', 'England', 'North Yorkshire', 'Skipton', 'BD23 1PL', 'Ermysted''s Grammar School entrance test', 'https://ermysteds.uk/wp-content/uploads/2026/04/Parents-Guide-Year-7-Sept-2027-Entry.pdf', null, true),
 ('a673a7b3f64a0b1052b9', 'Ripon Grammar School', 'England', 'North Yorkshire', 'Ripon', 'HG4 2DG', 'Ripon Grammar School selection test', 'https://www.northyorks.gov.uk/education-and-learning/school-admissions/selective-schools', null, true),
 ('3bf1571934a8319fcd2b', 'Skipton Girls'' High School', 'England', 'North Yorkshire', 'Skipton', 'BD23 1QL', 'Skipton Girls'' High School entrance test', 'https://www.northyorks.gov.uk/education-and-learning/school-admissions/selective-schools', null, true),
 ('e9d8a106141942d141c7', 'Devonport High School for Boys', 'England', 'Plymouth', 'Plymouth', 'PL1 5QP', 'Plymouth 11+', 'https://www.phsg.org/news/?nid=1&pid=3&storyid=1262', null, true),
 ('f34795364ea4f5ab105c', 'Devonport High School for Girls', 'England', 'Plymouth', 'Plymouth', 'PL2 3DL', 'Plymouth 11+', 'https://www.phsg.org/news/?nid=1&pid=3&storyid=1262', null, true),
 ('5c296e7db1cbf09b6690', 'Plymouth High School for Girls', 'England', 'Plymouth', 'Plymouth', 'PL4 6HT', 'Plymouth 11+', 'https://www.phsg.org/news/?nid=1&pid=3&storyid=1262', null, true),
 ('7ef78713d19b0dff082a', 'Kendrick School', 'England', 'Reading', 'Reading', 'RG1 5BN', 'Kendrick School entrance test', 'https://www.kendrick.reading.sch.uk/_site/data/files/users/admissions/2027/3AC2AB115A861CE1D468CC078A4D3627.pdf', null, true),
 ('2bbdae48bffc70e51bd4', 'Reading School', 'England', 'Reading', 'Reading', 'RG1 5LW', 'Reading School entrance test', 'https://www.reading-school.co.uk/admissions/year-7-entry', null, true),
 ('ec7ee38f7bccd47d1899', 'Ilford County High School', 'England', 'Redbridge', 'Ilford', 'IG6 2JB', 'Redbridge 11+', 'https://www.redbridge.gov.uk/%2011plus', null, true),
 ('e99cf2132ffa59024d0a', 'Woodford County High School', 'England', 'Redbridge', 'Woodford Green', 'IG8 9LA', 'Redbridge 11+', 'https://www.redbridge.gov.uk/%2011plus', null, true),
 ('eb37208e72bf8a16a659', 'Herschel Grammar School', 'England', 'Slough', 'Slough', 'SL1 3BW', 'Slough Consortium 11+', 'https://www.lgs.slough.sch.uk/page/?pid=195&title=Admission+to+Year+7+-+September+2027', null, true),
 ('51878b6d257df83ec006', 'Langley Grammar School', 'England', 'Slough', 'Langley', 'SL3 7QS', 'Slough Consortium 11+', 'https://www.lgs.slough.sch.uk/page/?pid=195&title=Admission+to+Year+7+-+September+2027', null, true),
 ('5c3c409c8d0c1a16506a', 'St Bernard''s Catholic Grammar School', 'England', 'Slough', 'Slough', 'SL3 7AF', 'Slough Consortium 11+', 'https://www.lgs.slough.sch.uk/page/?pid=195&title=Admission+to+Year+7+-+September+2027', null, true),
 ('8bb7094c9ede8129e9f5', 'Upton Court Grammar School', 'England', 'Slough', 'Slough', 'SL3 7PR', 'Slough Consortium 11+', 'https://www.lgs.slough.sch.uk/page/?pid=195&title=Admission+to+Year+7+-+September+2027', null, true),
 ('193eea7526dfd5451ffb', 'Southend High School for Boys', 'England', 'Southend-on-Sea', 'Southend-on-Sea', 'SS0 0RG', 'Essex CSSE 11+', 'https://csse.org.uk/practice-material/', 'csse', true),
 ('578d4c2a58cc11af6ddc', 'Southend High School for Girls', 'England', 'Southend-on-Sea', 'Southend-on-Sea', 'SS2 4UZ', 'Essex CSSE 11+', 'https://csse.org.uk/practice-material/', 'csse', true),
 ('c6345de6547fd3d97bc4', 'Westcliff High School for Boys Academy', 'England', 'Southend-on-Sea', 'Westcliff-on-Sea', 'SS0 0BP', 'Essex CSSE 11+', 'https://csse.org.uk/practice-material/', 'csse', true),
 ('a91fb6650ccf0b1ebeeb', 'Westcliff High School for Girls', 'England', 'Southend-on-Sea', 'Westcliff-on-Sea', 'SS0 0BS', 'Essex CSSE 11+', 'https://csse.org.uk/practice-material/', 'csse', true),
 ('47383a2773f853f0c0a6', 'St Joseph''s College', 'England', 'Stoke-on-Trent', 'Stoke-on-Trent', 'ST4 5NT', 'St Joseph''s College Stoke entrance test', 'https://www.stjosephstrentvale.com/admissions/', null, true),
 ('a4f84d9d4518f649a9ae', 'Nonsuch High School for Girls', 'England', 'Sutton', 'Sutton', 'SM3 8AB', 'Sutton Selective Eligibility Test', 'https://www.wcgschool.co.uk/content/?contentid=68&pid=16', null, true),
 ('10e67ba4c9f4627c1aab', 'Sutton Grammar School', 'England', 'Sutton', 'Sutton', 'SM1 4AS', 'Sutton Selective Eligibility Test', 'https://www.wcgschool.co.uk/content/?contentid=68&pid=16', null, true),
 ('2d92d84ca51635bd08d0', 'Wallington County Grammar School', 'England', 'Sutton', 'Wallington', 'SM6 7PH', 'Sutton Selective Eligibility Test', 'https://www.wcgschool.co.uk/content/?contentid=68&pid=16', null, true),
 ('a6aa1fa7a361dd40d93a', 'Wallington High School for Girls', 'England', 'Sutton', 'Wallington', 'SM6 0PH', 'Sutton Selective Eligibility Test', 'https://www.wcgschool.co.uk/content/?contentid=68&pid=16', null, true),
 ('e6d45e34962ec0f313a9', 'Wilson''s School', 'England', 'Sutton', 'Wallington', 'SM6 9JW', 'Sutton Selective Eligibility Test', 'https://www.wcgschool.co.uk/content/?contentid=68&pid=16', null, true),
 ('eccd29f909f19bcd9fc8', 'Haberdashers'' Adams', 'England', 'Telford and Wrekin', 'Newport', 'TF10 7BD', 'West Midlands Grammar Schools 11+', 'https://westmidlandsgrammarschools.co.uk/', null, true),
 ('29c7f198c21b22d721d9', 'Newport Girls'' High School Academy', 'England', 'Telford and Wrekin', 'Newport', 'TF10 7HL', 'West Midlands Grammar Schools 11+', 'https://westmidlandsgrammarschools.co.uk/', null, true),
 ('34a4012e1d609349e1b9', 'Churston Ferrers Grammar School Academy', 'England', 'Torbay', 'Churston Ferrers', 'TQ5 0LN', 'Torbay selective schools 11+', 'https://www.torbay.gov.uk/schools-and-learning/admissions/secondary-application-timetable/', null, true),
 ('6229543571145895a1a9', 'Torquay Boys'' Grammar School', 'England', 'Torbay', 'Torquay', 'TQ2 7EL', 'Torbay selective schools 11+', 'https://www.torbay.gov.uk/schools-and-learning/admissions/secondary-application-timetable/', null, true),
 ('f39d79e3268de0646556', 'Torquay Girls'' Grammar School', 'England', 'Torbay', 'Torquay', 'TQ2 7DY', 'Torbay selective schools 11+', 'https://www.torbay.gov.uk/schools-and-learning/admissions/secondary-application-timetable/', null, true),
 ('989061776fc576d15518', 'Altrincham Grammar School for Boys', 'England', 'Trafford', 'Altrincham', 'WA14 2RS', 'Trafford Grammar School Consortium entrance test', 'https://www.agsb.co.uk/news/?nid=1&pid=105&storyid=138', null, true),
 ('391e6e2bf75a525c6d89', 'Altrincham Grammar School for Girls', 'England', 'Trafford', 'Altrincham', 'WA14 2NL', 'Trafford Grammar School Consortium entrance test', 'https://www.agsb.co.uk/news/?nid=1&pid=105&storyid=138', null, true),
 ('d0c33c1dacdf66eac87c', 'Loreto Grammar School', 'England', 'Trafford', 'Altrincham', 'WA14 4AH', 'Loreto Grammar School Trafford entrance test', 'https://loretogrammar.co.uk/Admissions/Entry-into-Year-7-September-2027/', null, true),
 ('b9b79faf8ec282950ab5', 'Saint Ambrose College', 'England', 'Trafford', 'Altrincham', 'WA15 0HE', 'Saint Ambrose College entrance test', 'https://www.st-ambrosecollege.org.uk/page/?pid=503&title=Year+7+Admissions+2027', null, true),
 ('b22c79108ba7d02fb597', 'Sale Grammar School', 'England', 'Trafford', 'Sale', 'M33 3NH', 'Trafford Grammar School Consortium entrance test', 'https://www.agsb.co.uk/news/?nid=1&pid=105&storyid=138', null, true),
 ('f0adfa6e231c7be1b050', 'Stretford Grammar School', 'England', 'Trafford', 'Stretford', 'M32 8JB', 'Trafford Grammar School Consortium entrance test', 'https://www.agsb.co.uk/news/?nid=1&pid=105&storyid=138', null, true),
 ('cc5f7c30c236cad7e3b1', 'Urmston Grammar Academy', 'England', 'Trafford', 'Urmston', 'M41 5UG', 'Trafford Grammar School Consortium entrance test', 'https://www.agsb.co.uk/news/?nid=1&pid=105&storyid=138', null, true),
 ('ee7e4080d4827f3fc3e4', 'Queen Mary''s Grammar School', 'England', 'Walsall', 'Walsall', 'WS1 2PG', 'West Midlands Grammar Schools 11+', 'https://westmidlandsgrammarschools.co.uk/', null, true),
 ('bd84486def25404dfd91', 'Queen Mary''s High School', 'England', 'Walsall', 'Walsall', 'WS4 2AE', 'West Midlands Grammar Schools 11+', 'https://westmidlandsgrammarschools.co.uk/', null, true),
 ('3b6c80b6db22d883859e', 'Alcester Grammar School', 'England', 'Warwickshire', 'Alcester', 'B49 5ED', 'West Midlands Grammar Schools 11+', 'https://westmidlandsgrammarschools.co.uk/', null, true),
 ('d48987814ee40a26b665', 'King Edward VI School', 'England', 'Warwickshire', 'Stratford-upon-Avon', 'CV37 6BE', 'West Midlands Grammar Schools 11+', 'https://westmidlandsgrammarschools.co.uk/', null, true),
 ('8d0f19c3b718a775e7b2', 'Lawrence Sheriff School', 'England', 'Warwickshire', 'Rugby', 'CV21 3AG', 'West Midlands Grammar Schools 11+', 'https://westmidlandsgrammarschools.co.uk/', null, true),
 ('a610dd538f267018f874', 'Rugby High School', 'England', 'Warwickshire', 'Rugby', 'CV22 7RE', 'West Midlands Grammar Schools 11+', 'https://westmidlandsgrammarschools.co.uk/', null, true),
 ('0fef4ab1bfab832cbce6', 'Stratford Girls'' Grammar School', 'England', 'Warwickshire', 'Stratford-upon-Avon', 'CV37 9HA', 'West Midlands Grammar Schools 11+', 'https://westmidlandsgrammarschools.co.uk/', null, true),
 ('39920b9f5995123c8ed6', 'Queen Elizabeth Grammar School Penrith', 'England', 'Westmorland and Furness', 'Penrith', 'CA11 7EG', 'Queen Elizabeth Grammar School Penrith entrance test', 'https://qegspenrith.education/admissions/', null, true),
 ('3402fed121f1426a6293', 'Bishop Wordsworth''s Church of England Grammar School', 'England', 'Wiltshire', 'Salisbury', 'SP1 2ED', 'Bishop Wordsworth''s School selection test', 'https://www.bishopwordsworths.org.uk/admissions/year-7-admissions/frequently-asked-questions', null, true),
 ('3209ad962783ec580184', 'South Wilts Grammar School', 'England', 'Wiltshire', 'Salisbury', 'SP1 3JJ', 'South Wilts Grammar School selection test', 'https://www.swgs.wilts.sch.uk/the-11-plus-process/', null, true),
 ('eb986ebb8ba269588d10', 'Calday Grange Grammar School', 'England', 'Wirral', 'West Kirby', 'CH48 8GG', 'Wirral Consortium 11+', 'https://questassessments.com/parent-guidance-consortium/wirral-consortium-11-assessment', null, true),
 ('6d557327acf33f7b31e0', 'St Anselm''s College', 'England', 'Wirral', 'Birkenhead', 'CH43 1UQ', 'St Anselm''s College entrance exam', 'https://st-anselms.com/admissions/admissions-faqs/', null, true),
 ('575e91f717320b9411ec', 'Upton Hall School FCJ', 'England', 'Wirral', 'Upton', 'CH49 6LJ', 'Upton Hall School FCJ entrance exam', 'https://www.uptonhallschool.co.uk/page/?pid=1743&title=Useful+Entrance+Examination+sample+materials', null, true),
 ('d5121c0f8c6a51676692', 'West Kirby Grammar School', 'England', 'Wirral', 'West Kirby', 'CH48 5DP', 'Wirral Consortium 11+', 'https://questassessments.com/parent-guidance-consortium/wirral-consortium-11-assessment', null, true),
 ('d2dd600e5b13e9e4827d', 'Wirral Grammar School for Boys', 'England', 'Wirral', 'Bebington', 'CH63 3AQ', 'Wirral Consortium 11+', 'https://questassessments.com/parent-guidance-consortium/wirral-consortium-11-assessment', null, true),
 ('79ecc4a6f799611ab968', 'Wirral Grammar School for Girls', 'England', 'Wirral', 'Bebington', 'CH63 3AF', 'Wirral Consortium 11+', 'https://questassessments.com/parent-guidance-consortium/wirral-consortium-11-assessment', null, true),
 ('1142c32c7572d7bf9186', 'Wolverhampton Girls'' High School', 'England', 'Wolverhampton', 'Wolverhampton', 'WV6 0BY', 'West Midlands Grammar Schools 11+', 'https://westmidlandsgrammarschools.co.uk/', null, true),
 ('d9ecc50fd2afa9b4794d', 'Antrim Grammar School', 'Northern Ireland', 'Antrim and Newtownabbey', 'Antrim', 'BT41 1AF', 'SEAG Entrance Assessment', 'https://seagni.co.uk/guidance/practice-materials', 'seag', true),
 ('19eee1a6cad93b51a5cf', 'Ballyclare High School', 'Northern Ireland', 'Antrim and Newtownabbey', 'Ballyclare', 'BT39 9HJ', 'SEAG Entrance Assessment', 'https://seagni.co.uk/guidance/practice-materials', 'seag', true),
 ('3b74c7a343e7ea630f29', 'Belfast High School', 'Northern Ireland', 'Antrim and Newtownabbey', 'Newtownabbey', 'BT37 0PX', 'SEAG Entrance Assessment', 'https://seagni.co.uk/guidance/practice-materials', 'seag', true),
 ('28ebe2be930dcd02eb0f', 'Bangor Grammar School', 'Northern Ireland', 'Ards and North Down', 'Bangor', 'BT19 7QU', 'SEAG Entrance Assessment', 'https://seagni.co.uk/guidance/practice-materials', 'seag', true),
 ('4ce2673bb02577d9671d', 'Glenlola Collegiate School', 'Northern Ireland', 'Ards and North Down', 'Bangor', 'BT20 4TH', 'SEAG Entrance Assessment', 'https://seagni.co.uk/guidance/practice-materials', 'seag', true),
 ('a7c19629eb2d44b13754', 'Regent House School', 'Northern Ireland', 'Ards and North Down', 'Newtownards', 'BT23 4QA', 'SEAG Entrance Assessment', 'https://seagni.co.uk/guidance/practice-materials', 'seag', true),
 ('616d37a25ff7e431224b', 'Sullivan Upper School', 'Northern Ireland', 'Ards and North Down', 'Holywood', 'BT18 9EP', 'SEAG Entrance Assessment', 'https://seagni.co.uk/guidance/practice-materials', 'seag', true),
 ('b91eddeb33b65bcc1459', 'Banbridge Academy', 'Northern Ireland', 'Armagh City, Banbridge and Craigavon', 'Banbridge', 'BT32 4AQ', 'SEAG Entrance Assessment', 'https://seagni.co.uk/guidance/practice-materials', 'seag', true),
 ('94053bd1f84ca1d40f5d', 'Lurgan College', 'Northern Ireland', 'Armagh City, Banbridge and Craigavon', 'Lurgan', 'BT66 6JW', 'Dickson Plan senior high school', 'https://www.eani.org.uk/parents/types-of-school/school-type/post-primary/lurgan-college', null, false),
 ('d726b1ffbc4fb26fe3a3', 'Portadown College', 'Northern Ireland', 'Armagh City, Banbridge and Craigavon', 'Portadown', 'BT63 5BU', 'Dickson Plan senior high school', 'https://www.eani.org.uk/parents/types-of-school/school-type/post-primary/portadown-college-0', null, false),
 ('8c1a4fc9d13bcc0fcab9', 'St Patrick''s Grammar School', 'Northern Ireland', 'Armagh City, Banbridge and Craigavon', 'Armagh', 'BT61 7QZ', 'Non-academic Year 8 entry', 'https://www.eani.org.uk/parents/types-of-school/school-type/post-primary/st-patricks-grammar-school-armagh', null, false),
 ('7b1e9330ba1203a1e8d8', 'St Ronan''s College', 'Northern Ireland', 'Armagh City, Banbridge and Craigavon', 'Lurgan', 'BT67 9GQ', 'Non-academic Year 8 entry', 'https://www.eani.org.uk/parents/types-of-school/school-type/post-primary/st-ronans-college-lurgan', null, false),
 ('d619ce8e3b3bbfe95385', 'The Royal School, Armagh', 'Northern Ireland', 'Armagh City, Banbridge and Craigavon', 'Armagh', 'BT61 9DH', 'SEAG Entrance Assessment', 'https://seagni.co.uk/guidance/practice-materials', 'seag', true),
 ('2249b969044fa1c38b6f', 'Aquinas Diocesan Grammar School', 'Northern Ireland', 'Belfast', 'Belfast', 'BT6 0BY', 'SEAG Entrance Assessment', 'https://seagni.co.uk/guidance/practice-materials', 'seag', true),
 ('fc0ea879d6c41f542c1b', 'Belfast Royal Academy', 'Northern Ireland', 'Belfast', 'Belfast', 'BT14 6JL', 'SEAG Entrance Assessment', 'https://seagni.co.uk/guidance/practice-materials', 'seag', true),
 ('84fbeb3b6417c6d3a624', 'Bloomfield Collegiate School', 'Northern Ireland', 'Belfast', 'Belfast', 'BT5 6HU', 'SEAG Entrance Assessment', 'https://seagni.co.uk/guidance/practice-materials', 'seag', true),
 ('b290dbd5d1caca2d0a9e', 'Campbell College', 'Northern Ireland', 'Belfast', 'Belfast', 'BT4 2ND', 'SEAG Entrance Assessment', 'https://seagni.co.uk/guidance/practice-materials', 'seag', true),
 ('b6e4893bf306f9e3b9ec', 'Dominican College, Fortwilliam', 'Northern Ireland', 'Belfast', 'Belfast', 'BT15 4AQ', 'SEAG Entrance Assessment', 'https://seagni.co.uk/guidance/practice-materials', 'seag', true),
 ('859ffda14af24d3ae9a5', 'Grosvenor Grammar School', 'Northern Ireland', 'Belfast', 'Belfast', 'BT5 6BA', 'SEAG Entrance Assessment', 'https://seagni.co.uk/guidance/practice-materials', 'seag', true),
 ('1e516c68f5cb57fdc382', 'Hunterhouse College', 'Northern Ireland', 'Belfast', 'Belfast', 'BT10 0LE', 'SEAG Entrance Assessment', 'https://seagni.co.uk/guidance/practice-materials', 'seag', true),
 ('643b94cf2bf7147ede47', 'Methodist College Belfast', 'Northern Ireland', 'Belfast', 'Belfast', 'BT9 6BY', 'SEAG Entrance Assessment', 'https://seagni.co.uk/guidance/practice-materials', 'seag', true),
 ('6352fc4df9bad66c1d4d', 'Our Lady and St Patrick''s College, Knock', 'Northern Ireland', 'Belfast', 'Belfast', 'BT5 7DL', 'SEAG Entrance Assessment', 'https://seagni.co.uk/guidance/practice-materials', 'seag', true),
 ('01c7cbc7cc37df4f9bdb', 'Rathmore Grammar School', 'Northern Ireland', 'Belfast', 'Belfast', 'BT10 0LF', 'SEAG Entrance Assessment', 'https://seagni.co.uk/guidance/practice-materials', 'seag', true),
 ('9539b2e34fa9184890da', 'St Dominic''s High School', 'Northern Ireland', 'Belfast', 'Belfast', 'BT12 6AE', 'SEAG Entrance Assessment', 'https://seagni.co.uk/guidance/practice-materials', 'seag', true),
 ('76d7052f422b20c6cf61', 'St Malachy''s College', 'Northern Ireland', 'Belfast', 'Belfast', 'BT15 2AE', 'SEAG Entrance Assessment', 'https://seagni.co.uk/guidance/practice-materials', 'seag', true),
 ('fe4f1d356a860d694cda', 'St Mary''s Christian Brothers'' Grammar School', 'Northern Ireland', 'Belfast', 'Belfast', 'BT11 8NR', 'SEAG Entrance Assessment', 'https://seagni.co.uk/guidance/practice-materials', 'seag', true),
 ('71b094cf0fc21f630001', 'Strathearn School', 'Northern Ireland', 'Belfast', 'Belfast', 'BT4 2AU', 'SEAG Entrance Assessment', 'https://seagni.co.uk/guidance/practice-materials', 'seag', true),
 ('740cb675938bf4e5f2f6', 'The Royal Belfast Academical Institution', 'Northern Ireland', 'Belfast', 'Belfast', 'BT1 6DL', 'SEAG Entrance Assessment', 'https://seagni.co.uk/guidance/practice-materials', 'seag', true),
 ('6f6979e1f0a28bcd0e5e', 'Victoria College Belfast', 'Northern Ireland', 'Belfast', 'Belfast', 'BT9 6JA', 'SEAG Entrance Assessment', 'https://seagni.co.uk/guidance/practice-materials', 'seag', true),
 ('9398af05a16e45da6b29', 'Wellington College Belfast', 'Northern Ireland', 'Belfast', 'Belfast', 'BT7 3HE', 'SEAG Entrance Assessment', 'https://seagni.co.uk/guidance/practice-materials', 'seag', true),
 ('cc467deb1ddb6adc392b', 'Coleraine Grammar School', 'Northern Ireland', 'Causeway Coast and Glens', 'Coleraine', 'BT51 3LA', 'SEAG Entrance Assessment', 'https://seagni.co.uk/guidance/practice-materials', 'seag', true),
 ('bfa931ef588885431009', 'Dalriada School', 'Northern Ireland', 'Causeway Coast and Glens', 'Ballymoney', 'BT53 6BL', 'SEAG Entrance Assessment', 'https://seagni.co.uk/guidance/practice-materials', 'seag', true),
 ('cdc761e5b783a14f904c', 'Dominican College, Portstewart', 'Northern Ireland', 'Causeway Coast and Glens', 'Portstewart', 'BT55 7PF', 'Non-academic Year 8 entry', 'https://www.eani.org.uk/parents/types-of-school/school-type/post-primary/dominican-college-portstewart', null, false),
 ('e64e8fc332f24818f594', 'Limavady Grammar School', 'Northern Ireland', 'Causeway Coast and Glens', 'Limavady', 'BT49 9ET', 'SEAG Entrance Assessment', 'https://seagni.co.uk/guidance/practice-materials', 'seag', true),
 ('adf541d4d25c6f071f9b', 'Loreto College, Coleraine', 'Northern Ireland', 'Causeway Coast and Glens', 'Coleraine', 'BT51 3JZ', 'Non-academic Year 8 entry', 'https://www.eani.org.uk/parents/types-of-school/school-type/post-primary/loreto-college-coleraine', null, false),
 ('b0a12f736c6ec65599ae', 'Foyle College', 'Northern Ireland', 'Derry City and Strabane', 'Derry / Londonderry', 'BT47 6LR', 'SEAG Entrance Assessment', 'https://seagni.co.uk/guidance/practice-materials', 'seag', true),
 ('768ef2845395d4a9feae', 'Lumen Christi College', 'Northern Ireland', 'Derry City and Strabane', 'Derry / Londonderry', 'BT48 6UJ', 'SEAG Entrance Assessment', 'https://seagni.co.uk/guidance/practice-materials', 'seag', true),
 ('135fe84c9dd511cc7f2f', 'St Columb''s College', 'Northern Ireland', 'Derry City and Strabane', 'Derry / Londonderry', 'BT48 8NH', 'SEAG Entrance Assessment', 'https://seagni.co.uk/guidance/practice-materials', 'seag', true),
 ('10fe4e803beff4a3278b', 'Strabane Academy', 'Northern Ireland', 'Derry City and Strabane', 'Strabane', 'BT82 8LD', 'SEAG Entrance Assessment', 'https://seagni.co.uk/guidance/practice-materials', 'seag', true),
 ('236c01451898eb89e900', 'Thornhill College', 'Northern Ireland', 'Derry City and Strabane', 'Derry / Londonderry', 'BT48 8JF', 'SEAG Entrance Assessment', 'https://seagni.co.uk/guidance/practice-materials', 'seag', true),
 ('cca0fe6a55c066f13256', 'Christian Brothers'' Grammar School, Omagh', 'Northern Ireland', 'Fermanagh and Omagh', 'Omagh', 'BT78 1LD', 'SEAG Entrance Assessment', 'https://seagni.co.uk/guidance/practice-materials', 'seag', true),
 ('3ed262add293e2bb58da', 'Enniskillen Royal Grammar School', 'Northern Ireland', 'Fermanagh and Omagh', 'Enniskillen', 'BT74 6DQ', 'SEAG Entrance Assessment', 'https://seagni.co.uk/guidance/practice-materials', 'seag', true),
 ('a52e2f0f12b05696376a', 'Loreto Grammar School, Omagh', 'Northern Ireland', 'Fermanagh and Omagh', 'Omagh', 'BT78 1DL', 'SEAG Entrance Assessment', 'https://seagni.co.uk/guidance/practice-materials', 'seag', true),
 ('8e9aea9fcbfeba1ff34a', 'Mount Lourdes Grammar School', 'Northern Ireland', 'Fermanagh and Omagh', 'Enniskillen', 'BT74 6AB', 'SEAG Entrance Assessment', 'https://seagni.co.uk/guidance/practice-materials', 'seag', true),
 ('23f2f83ccdb8877a1323', 'Omagh Academy Grammar School', 'Northern Ireland', 'Fermanagh and Omagh', 'Omagh', 'BT78 1HF', 'SEAG Entrance Assessment', 'https://seagni.co.uk/guidance/practice-materials', 'seag', true),
 ('d1d248ff5cd1128cbda1', 'St Michael''s College', 'Northern Ireland', 'Fermanagh and Omagh', 'Enniskillen', 'BT74 6DE', 'SEAG Entrance Assessment', 'https://seagni.co.uk/guidance/practice-materials', 'seag', true),
 ('0a287ca297041613f34a', 'Friends'' School Lisburn', 'Northern Ireland', 'Lisburn and Castlereagh', 'Lisburn', 'BT28 3BH', 'SEAG Entrance Assessment', 'https://seagni.co.uk/guidance/practice-materials', 'seag', true),
 ('72171b87ca98b2799fff', 'Wallace High School', 'Northern Ireland', 'Lisburn and Castlereagh', 'Lisburn', 'BT28 3AD', 'SEAG Entrance Assessment', 'https://seagni.co.uk/guidance/practice-materials', 'seag', true),
 ('b71c272250acecda7b21', 'Rainey Endowed School', 'Northern Ireland', 'Mid Ulster', 'Magherafelt', 'BT45 5DB', 'SEAG Entrance Assessment', 'https://seagni.co.uk/guidance/practice-materials', 'seag', true),
 ('61f076e5d62bc713a63c', 'St Joseph''s Grammar School, Donaghmore', 'Northern Ireland', 'Mid Ulster', 'Donaghmore', 'BT70 3HE', 'SEAG Entrance Assessment', 'https://seagni.co.uk/guidance/practice-materials', 'seag', true),
 ('c2152a787f5217ea5439', 'St Mary''s Grammar School', 'Northern Ireland', 'Mid Ulster', 'Magherafelt', 'BT45 6BE', 'SEAG Entrance Assessment', 'https://seagni.co.uk/guidance/practice-materials', 'seag', true),
 ('f68142ca46357f1328e7', 'St Patrick''s Academy', 'Northern Ireland', 'Mid Ulster', 'Dungannon', 'BT71 6DS', 'SEAG Entrance Assessment', 'https://seagni.co.uk/guidance/practice-materials', 'seag', true),
 ('bc18c55d1a0959e90b09', 'The Royal School, Dungannon', 'Northern Ireland', 'Mid Ulster', 'Dungannon', 'BT71 6EG', 'SEAG Entrance Assessment', 'https://seagni.co.uk/guidance/practice-materials', 'seag', true),
 ('98ad3a99f6ae9b370a7c', 'Ballymena Academy', 'Northern Ireland', 'Mid and East Antrim', 'Ballymena', 'BT42 1AJ', 'SEAG Entrance Assessment', 'https://seagni.co.uk/guidance/practice-materials', 'seag', true),
 ('9051467d5a1ac4595275', 'Cambridge House Grammar School', 'Northern Ireland', 'Mid and East Antrim', 'Ballymena', 'BT42 2EH', 'SEAG Entrance Assessment', 'https://seagni.co.uk/guidance/practice-materials', 'seag', true),
 ('8086b7bc58b8fd0df472', 'Carrickfergus Grammar School', 'Northern Ireland', 'Mid and East Antrim', 'Carrickfergus', 'BT38 7RA', 'SEAG Entrance Assessment', 'https://seagni.co.uk/guidance/practice-materials', 'seag', true),
 ('82a9eaaa21659151cf87', 'Larne Grammar School', 'Northern Ireland', 'Mid and East Antrim', 'Larne', 'BT40 1PQ', 'SEAG Entrance Assessment', 'https://seagni.co.uk/guidance/practice-materials', 'seag', true),
 ('af128595435c485836b6', 'St Louis Grammar School, Ballymena', 'Northern Ireland', 'Mid and East Antrim', 'Ballymena', 'BT43 5DW', 'SEAG Entrance Assessment', 'https://seagni.co.uk/guidance/practice-materials', 'seag', true),
 ('b71074701610029c68fc', 'Abbey Christian Brothers'' Grammar School', 'Northern Ireland', 'Newry, Mourne and Down', 'Newry', 'BT34 1QN', 'SEAG Entrance Assessment', 'https://seagni.co.uk/guidance/practice-materials', 'seag', true),
 ('1e973aecdcf791b753b1', 'Assumption Grammar School', 'Northern Ireland', 'Newry, Mourne and Down', 'Ballynahinch', 'BT24 8EA', 'SEAG Entrance Assessment', 'https://seagni.co.uk/guidance/practice-materials', 'seag', true),
 ('8d739166af4a21c83e96', 'Down High School', 'Northern Ireland', 'Newry, Mourne and Down', 'Downpatrick', 'BT30 6SL', 'SEAG Entrance Assessment', 'https://seagni.co.uk/guidance/practice-materials', 'seag', true),
 ('93851d0c4904796b06e4', 'Lecale Trinity Grammar School', 'Northern Ireland', 'Newry, Mourne and Down', 'Downpatrick', 'BT30 6NJ', 'SEAG Entrance Assessment', 'https://seagni.co.uk/guidance/practice-materials', 'seag', true),
 ('ad389ced8dce0d55adf2', 'Our Lady''s Grammar School', 'Northern Ireland', 'Newry, Mourne and Down', 'Newry', 'BT35 6DY', 'SEAG Entrance Assessment', 'https://seagni.co.uk/guidance/practice-materials', 'seag', true),
 ('3ecbad022cb58b691fdc', 'Sacred Heart Grammar School', 'Northern Ireland', 'Newry, Mourne and Down', 'Newry', 'BT34 1PR', 'SEAG Entrance Assessment', 'https://seagni.co.uk/guidance/practice-materials', 'seag', true),
 ('492ce1407cbf786a8dfd', 'St Colman''s College', 'Northern Ireland', 'Newry, Mourne and Down', 'Newry', 'BT35 6PP', 'SEAG Entrance Assessment', 'https://seagni.co.uk/guidance/practice-materials', 'seag', true),
 ('8d3ef3dca1d9fc5a5f85', 'St Louis Grammar School, Kilkeel', 'Northern Ireland', 'Newry, Mourne and Down', 'Kilkeel', 'BT34 4EU', 'SEAG Entrance Assessment', 'https://seagni.co.uk/guidance/practice-materials', 'seag', true);

create table myrank_private.learner_school_plans (
  learner_id uuid primary key references public.mr_learners(id) on delete cascade,
  education_system text not null check(education_system in ('England','Northern Ireland')),
  intake_year integer not null check(intake_year between 2024 and 2100),
  exam_language text not null check(exam_language in ('English','Gaeilge')),
  school_ids text[] not null check(cardinality(school_ids)<=5),
  updated_at timestamptz not null default now()
);

alter table public.mr_learners add column appearance_ready_at timestamptz;
update public.mr_learners set appearance_ready_at=created_at where username is not null;

create table myrank_private.child_credentials (
  learner_id uuid primary key references public.mr_learners(id) on delete cascade,
  username text not null unique check(username ~ '^[a-z0-9][a-z0-9_-]{2,19}$'),
  password_hash text not null,
  failed_attempts integer not null default 0,
  last_failure_at timestamptz
);
create table myrank_private.child_login_limits (
  shard integer not null,
  bucket timestamptz not null,
  hits integer not null,
  primary key(shard,bucket)
);
revoke all on myrank_private.school_routes,myrank_private.schools,myrank_private.learner_school_plans,
 myrank_private.child_credentials,myrank_private.child_login_limits from public,anon,authenticated;

create function public.list_target_schools()
returns jsonb language plpgsql stable security definer set search_path='' as $$
begin
  perform myrank_private.require_role(array['parent']);
  return (select jsonb_agg(to_jsonb(s) order by nation,name,id) from myrank_private.schools s);
end;
$$;

create function myrank_private.save_school_plan(
  p_learner_id uuid,p_school_ids text[],p_intake_year integer,p_education_system text,p_exam_language text)
returns void language plpgsql security definer set search_path='' as $$
begin
  if p_school_ids is null or cardinality(p_school_ids)>5
    or (select count(distinct id) from unnest(p_school_ids) ids(id))<>cardinality(p_school_ids)
    or (select count(*) from myrank_private.schools where id=any(p_school_ids))<>cardinality(p_school_ids)
    or p_intake_year is null or not (
      p_intake_year between extract(year from (now() at time zone 'Europe/London')+interval '4 months')::integer
        and extract(year from (now() at time zone 'Europe/London')+interval '4 months')::integer+7
      or exists(select 1 from myrank_private.learner_school_plans where learner_id=p_learner_id and intake_year=p_intake_year)
    )
    or p_education_system is null or p_education_system not in ('England','Northern Ireland')
    or p_exam_language is null or p_exam_language not in ('English','Gaeilge') then
    raise exception 'Check the intake year, school system, exam language and up to five distinct target schools.' using errcode='22023';
  end if;
  insert into myrank_private.learner_school_plans(learner_id,school_ids,intake_year,education_system,exam_language)
    values(p_learner_id,p_school_ids,p_intake_year,p_education_system,p_exam_language)
    on conflict(learner_id) do update set school_ids=excluded.school_ids,intake_year=excluded.intake_year,
      education_system=excluded.education_system,exam_language=excluded.exam_language,updated_at=now();
  perform myrank_private.audit('school_plan.saved',p_learner_id,p_learner_id);
end;
$$;

create function myrank_private.save_child_credential(p_learner_id uuid,p_username text,p_password text)
returns void language plpgsql security definer set search_path='' as $$
declare v_username text := lower(trim(p_username));
begin
  if v_username is null or v_username !~ '^[a-z0-9][a-z0-9_-]{2,19}$'
    or p_password is null or length(p_password)<12 or octet_length(p_password)>72
    or lower(p_password)=v_username then
    raise exception 'Use a 3–20 character username and a separate password with at least 12 characters and at most 72 UTF-8 bytes.' using errcode='22023';
  end if;
  begin
    insert into myrank_private.child_credentials(learner_id,username,password_hash)
      values(p_learner_id,v_username,extensions.crypt(p_password,extensions.gen_salt('bf',10)))
      on conflict(learner_id) do update set username=excluded.username,password_hash=excluded.password_hash,
        failed_attempts=0,last_failure_at=null;
  exception when unique_violation then
    raise exception 'That username is unavailable. Choose a different one.' using errcode='22023';
  end;
  update myrank_private.child_sessions set revoked_at=now() where learner_id=p_learner_id and revoked_at is null;
  perform myrank_private.audit('child_credential.updated',p_learner_id,p_learner_id);
end;
$$;

create function public.create_target_learner(
  p_name text,p_year_group integer,p_school_ids text[],p_intake_year integer,
  p_education_system text,p_exam_language text,p_username text,p_password text)
returns jsonb language plpgsql security definer set search_path='' as $$
declare v_learner jsonb; v_id uuid;
begin
  perform myrank_private.require_role(array['parent']);
  if not exists(select 1 from auth.users where id=auth.uid() and email_confirmed_at is not null) then
    raise exception 'Please confirm your parent email first.' using errcode='42501';
  end if;
  if p_year_group is null or
     (p_education_system='Northern Ireland' and p_year_group not between 4 and 7) or
     (p_education_system='England' and p_year_group not between 3 and 6) then
    raise exception 'Check the learner’s current school year.' using errcode='22023';
  end if;
  -- Serialize profile creation for a family so the existing household cap also holds under retries.
  perform pg_advisory_xact_lock(hashtextextended(auth.uid()::text,824));
  v_learner := public.create_learner(p_name,p_year_group,'fox');
  v_id := (v_learner->>'id')::uuid;
  perform myrank_private.save_school_plan(v_id,p_school_ids,p_intake_year,p_education_system,p_exam_language);
  perform myrank_private.save_child_credential(v_id,p_username,p_password);
  return v_learner;
end;
$$;

create function public.update_school_plan(
  p_learner_id uuid,p_school_ids text[],p_intake_year integer,p_education_system text,p_exam_language text)
returns jsonb language plpgsql security definer set search_path='' as $$
begin
  perform myrank_private.require_role(array['parent']);
  if not myrank_private.is_parent(p_learner_id) then raise exception 'Access denied' using errcode='42501'; end if;
  perform myrank_private.consume_limit('school_plan',30,60);
  perform myrank_private.save_school_plan(p_learner_id,p_school_ids,p_intake_year,p_education_system,p_exam_language);
  return jsonb_build_object('complete',cardinality(p_school_ids)>=3);
end;
$$;

create function public.manage_child_credential(p_learner_id uuid,p_username text default null,p_password text default null)
returns jsonb language plpgsql security definer set search_path='' as $$
begin
  perform myrank_private.require_role(array['parent']);
  if not exists(select 1 from public.mr_parent_learner_links where learner_id=p_learner_id
    and parent_id=auth.uid() and relationship='owner' and status='active')
    or not exists(select 1 from auth.users where id=auth.uid() and email_confirmed_at is not null) then
    raise exception 'Access denied' using errcode='42501';
  end if;
  perform myrank_private.consume_limit('child_credential',14,3600);
  if p_username is null and p_password is null then
    perform 1 from myrank_private.child_credentials where learner_id=p_learner_id for update;
    update myrank_private.child_sessions set revoked_at=now() where learner_id=p_learner_id and revoked_at is null;
    perform myrank_private.audit('child_credential.sessions_revoked',p_learner_id,p_learner_id);
  else
    perform myrank_private.save_child_credential(p_learner_id,p_username,p_password);
  end if;
  return jsonb_build_object('saved',true);
end;
$$;

create function public.child_sign_in(p_username text,p_password text)
returns jsonb language plpgsql security definer set search_path='' as $$
declare
  v_username text:=lower(trim(p_username));
  v_bucket timestamptz:=date_trunc('minute',clock_timestamp());
  v_shard integer;
  v_hits integer;
  v_credential myrank_private.child_credentials;
  v_learner public.mr_learners;
  v_token text;
  v_expiry timestamptz;
  v_password_hash text;
  v_denied constant jsonb := '{"authenticated":false}';
begin
  if v_username is null or v_username !~ '^[a-z0-9][a-z0-9_-]{2,19}$'
    or p_password is null or length(p_password)<12 or octet_length(p_password)>72 then return v_denied; end if;

  -- Limit expensive password hashing even on unknown usernames. Per-account failures persist
  -- because a denial is returned as data. The gateway also needs its own request limiter.
  v_shard:=get_byte(extensions.digest(v_username,'sha256'),0)%16;
  delete from myrank_private.child_login_limits where bucket<v_bucket-interval '10 minutes';
  insert into myrank_private.child_login_limits(shard,bucket,hits) values(v_shard,v_bucket,1)
    on conflict(shard,bucket) do update set hits=myrank_private.child_login_limits.hits+1
      where myrank_private.child_login_limits.hits<12 returning hits into v_hits;
  if v_hits is null then return v_denied; end if;

  select * into v_credential from myrank_private.child_credentials where username=v_username for update;
  if v_credential.last_failure_at>now()-interval '10 minutes' and v_credential.failed_attempts>=6 then
    return v_denied;
  end if;
  v_password_hash := extensions.crypt(p_password,coalesce(v_credential.password_hash,'$2a$10$......................'));
  if v_credential.learner_id is null then return v_denied; end if;
  if v_password_hash is distinct from v_credential.password_hash then
    update myrank_private.child_credentials
      set failed_attempts=case when last_failure_at>now()-interval '10 minutes' then failed_attempts+1 else 1 end,
      last_failure_at=now() where learner_id=v_credential.learner_id;
    return v_denied;
  end if;
  select l.* into v_learner from public.mr_learners l
   join public.mr_parent_learner_links a on a.learner_id=l.id and a.parent_id=l.created_by and a.status='active' and a.relationship='owner'
   join public.mr_profiles p on p.id=a.parent_id and p.disabled_at is null and p.role='parent'
   where l.id=v_credential.learner_id;
  if v_learner.id is null then return v_denied; end if;
  update myrank_private.child_credentials set failed_attempts=0,last_failure_at=null where learner_id=v_learner.id;
  v_token:=encode(extensions.gen_random_bytes(32),'hex');
  v_expiry:=now()+interval '24 hours';
  insert into myrank_private.child_sessions(token_hash,learner_id,parent_id,expires_at)
    values(encode(extensions.digest(v_token,'sha256'),'hex'),v_learner.id,v_learner.created_by,v_expiry);
  return jsonb_build_object('authenticated',true,'token',v_token,'learner',to_jsonb(v_learner),'expires_at',v_expiry);
end;
$$;

create or replace function public.save_child_appearance(p_avatar text,p_theme text,p_child_token text)
returns jsonb language plpgsql security definer set search_path='' as $$
declare
  v_id uuid:=myrank_private.child_learner(p_child_token);
  v_saved public.mr_learners;
begin
  perform myrank_private.consume_limit('save_child_appearance',30,60,p_child_token);
  update public.mr_learners set avatar=p_avatar,theme=p_theme,
    appearance_ready_at=coalesce(appearance_ready_at,now())
    where id=v_id returning * into strict v_saved;
  return jsonb_build_object('avatar',v_saved.avatar,'theme',v_saved.theme);
end;
$$;

revoke all on function public.list_target_schools(),public.create_target_learner(text,integer,text[],integer,text,text,text,text),
 public.update_school_plan(uuid,text[],integer,text,text),public.manage_child_credential(uuid,text,text),public.child_sign_in(text,text)
 from public,anon,authenticated;
grant execute on function public.list_target_schools(),public.create_target_learner(text,integer,text[],integer,text,text,text,text),
 public.update_school_plan(uuid,text[],integer,text,text),public.manage_child_credential(uuid,text,text) to authenticated;
grant execute on function public.child_sign_in(text,text) to anon;

notify pgrst,'reload schema';
commit;
