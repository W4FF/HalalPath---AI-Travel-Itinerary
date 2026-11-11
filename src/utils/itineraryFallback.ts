import { Activity } from '../types';

interface DestinationPlace {
  title: string;
  description: string;
  category: Activity['category'];
  latitude?: number;
  longitude?: number;
}

interface ItineraryFallbackOptions {
  location?: string;
  availableFrom?: string;
  availableUntil?: string;
  tripDays?: number;
  interests?: string[];
}

const DESTINATION_PLACES: Record<string, DestinationPlace[]> = {
  Tokyo: [
    { title: 'Senso-ji Temple and Asakusa', description: 'Explore one of Tokyo’s best-known temple districts. Check current hours before you go.', category: 'Sightseeing' },
    { title: 'Tokyo Skytree area', description: 'Take in the city views and explore the shops and attractions nearby. Check ticket prices in advance.', category: 'Sightseeing' },
    { title: 'Meiji Shrine', description: 'Take a peaceful walk through the forested grounds near Harajuku.', category: 'Sightseeing' },
    { title: 'Shibuya Crossing and shopping', description: 'See the famous crossing, then browse the surrounding shops and cafés.', category: 'Sightseeing' },
    { title: 'Find a halal-friendly meal nearby', description: 'Search for nearby restaurants and confirm halal status directly with the venue.', category: 'Halal Food' },
    { title: 'Ueno Park and its museums', description: 'Enjoy a spacious park walk and choose a museum that fits your interests. Check exhibit hours.', category: 'Sightseeing' },
    { title: 'Harajuku and Omotesando stroll', description: 'Explore colorful side streets, design shops, and leafy Omotesando on foot.', category: 'Sightseeing' },
    { title: 'teamLab Planets area', description: 'Explore an immersive digital-art experience and nearby Toyosu waterfront. Check tickets ahead.', category: 'Sightseeing' },
    { title: 'Yanaka Ginza neighborhood walk', description: 'Wander a quieter old-Tokyo shopping street and nearby lanes at an easy pace.', category: 'Sightseeing' },
    { title: 'Shinjuku Gyoen garden break', description: 'Slow down among landscaped gardens and wide lawns. Check opening days and entry details.', category: 'Sightseeing' },
    { title: 'Find a quiet prayer break in Tokyo', description: 'Look up a nearby mosque or prayer space and confirm visitor access before going.', category: 'Prayer' },
  ],
  Kyoto: [
    { title: 'Fushimi Inari Taisha', description: 'Walk through the famous torii gates. The full mountain route takes a few hours.', category: 'Sightseeing' },
    { title: 'Kiyomizu-dera', description: 'Visit the hillside temple and stroll through the historic streets nearby. Check current hours.', category: 'Sightseeing' },
    { title: 'Arashiyama Bamboo Grove', description: 'Take an early or late walk through the bamboo grove and riverside area.', category: 'Sightseeing' },
    { title: 'Nishiki Market', description: 'Browse Kyoto’s central food market. Ask vendors about ingredients and halal status.', category: 'Sightseeing' },
    { title: 'Find a halal-friendly meal nearby', description: 'Search for nearby restaurants and confirm halal status directly with the venue.', category: 'Halal Food' },
    { title: 'Gion and Hanamikoji evening walk', description: 'Explore Kyoto’s historic streets respectfully and enjoy the traditional architecture.', category: 'Sightseeing' },
    { title: 'Philosopher’s Path', description: 'Take a relaxed canal-side walk past small temples and seasonal scenery.', category: 'Sightseeing' },
    { title: 'Nijo Castle', description: 'Explore the historic castle grounds and gardens. Check current hours and admission.', category: 'Sightseeing' },
    { title: 'Kinkaku-ji and the north Kyoto area', description: 'Visit the Golden Pavilion and pair it with another nearby garden or temple.', category: 'Sightseeing' },
    { title: 'Kyoto Imperial Palace gardens', description: 'Enjoy a spacious, peaceful walk through the former imperial grounds.', category: 'Sightseeing' },
    { title: 'Find a quiet prayer break in Kyoto', description: 'Look up a nearby mosque or prayer space and confirm visitor access before going.', category: 'Prayer' },
  ],
  Osaka: [
    { title: 'Osaka Castle Park', description: 'Explore the castle grounds and surrounding park. Check museum hours and entry prices.', category: 'Sightseeing' },
    { title: 'Dotonbori', description: 'See the canal, Glico sign, and lively street-food district. Confirm ingredients before eating.', category: 'Sightseeing' },
    { title: 'Kuromon Market', description: 'Browse Osaka’s popular market and check with vendors about ingredients and halal status.', category: 'Sightseeing' },
    { title: 'Umeda Sky Building', description: 'Take in the city views from the observatory. Check ticket prices before visiting.', category: 'Sightseeing' },
    { title: 'Find a halal-friendly meal nearby', description: 'Search for nearby restaurants and confirm halal status directly with the venue.', category: 'Halal Food' },
    { title: 'Shinsekai and Tsutenkaku', description: 'Explore Osaka’s retro entertainment district and check observatory hours.', category: 'Sightseeing' },
    { title: 'Namba Yasaka Shrine', description: 'Visit the distinctive lion-head shrine near Namba and combine it with a neighborhood stroll.', category: 'Sightseeing' },
    { title: 'Nakanoshima riverside and rose garden', description: 'Take an easy city walk along the river and relax in the public garden.', category: 'Sightseeing' },
    { title: 'America-mura and Shinsaibashi', description: 'Browse youth fashion, street art, and covered shopping arcades in central Osaka.', category: 'Sightseeing' },
    { title: 'Sumiyoshi Taisha', description: 'Explore one of Osaka’s oldest shrines and its peaceful grounds. Check access details.', category: 'Sightseeing' },
    { title: 'Find a quiet prayer break in Osaka', description: 'Look up a nearby mosque or prayer space and confirm visitor access before going.', category: 'Prayer' },
  ],
  Nara: [
    { title: 'Nara Park', description: 'Walk through the park and see its famous free-roaming deer.', category: 'Sightseeing' },
    { title: 'Todai-ji Temple', description: 'Visit the Great Buddha Hall. Check current opening hours and entry prices.', category: 'Sightseeing' },
    { title: 'Kasuga Taisha', description: 'Explore the shrine and its lantern-lined paths in the forest.', category: 'Sightseeing' },
    { title: 'Naramachi historic district', description: 'Wander through the old merchant district and browse its small shops.', category: 'Sightseeing' },
    { title: 'Find a halal-friendly meal nearby', description: 'Search for nearby restaurants and confirm halal status directly with the venue.', category: 'Halal Food' },
    { title: 'Isuien Garden', description: 'Enjoy a calm stroll through a traditional garden with views toward nearby landmarks.', category: 'Sightseeing' },
    { title: 'Yoshikien Garden', description: 'Visit a peaceful garden with several distinct landscapes. Check opening details before going.', category: 'Sightseeing' },
    { title: 'Mount Wakakusa viewpoint', description: 'Take a gentle uphill walk for open views over Nara. Check trail access and weather.', category: 'Sightseeing' },
    { title: 'Nara National Museum', description: 'Explore Buddhist art and local history. Check current exhibitions and opening hours.', category: 'Sightseeing' },
    { title: 'Naramachi craft and cafe lanes', description: 'Browse restored merchant houses, small craft shops, and quiet backstreets.', category: 'Sightseeing' },
    { title: 'Find a quiet prayer break in Nara', description: 'Look up a nearby mosque or prayer space and confirm visitor access before going.', category: 'Prayer' },
  ],
  Hokkaido: [
    { title: 'Odori Park', description: 'Take a relaxing walk through the green space in central Sapporo.', category: 'Sightseeing' },
    { title: 'Sapporo Clock Tower', description: 'See one of Sapporo’s best-known historic landmarks. Check current opening hours.', category: 'Sightseeing' },
    { title: 'Sapporo TV Tower', description: 'Get a view across Odori Park and the city. Check ticket prices before visiting.', category: 'Sightseeing' },
    { title: 'Tanukikoji Shopping Street', description: 'Browse the covered shopping arcade in central Sapporo.', category: 'Sightseeing' },
    { title: 'Find a halal-friendly meal nearby', description: 'Search for nearby restaurants and confirm halal status directly with the venue.', category: 'Halal Food' },
    { title: 'Hokkaido Shrine and Maruyama Park', description: 'Pair a forested park walk with a visit to Sapporo’s well-known shrine grounds.', category: 'Sightseeing' },
    { title: 'Hokkaido University campus walk', description: 'Enjoy tree-lined paths and historic campus buildings close to central Sapporo.', category: 'Sightseeing' },
    { title: 'Sapporo Beer Museum', description: 'Learn about Hokkaido’s brewing history and check tour options before visiting.', category: 'Sightseeing' },
    { title: 'Jozankei onsen and riverside', description: 'Plan a slower scenic outing among hot-spring streets and river views; check transport first.', category: 'Sightseeing' },
    { title: 'Moerenuma Park', description: 'Explore a large sculptural landscape park. Check seasonal access and travel time.', category: 'Sightseeing' },
    { title: 'Find a quiet prayer break in Sapporo', description: 'Look up a nearby mosque or prayer space and confirm visitor access before going.', category: 'Prayer' },
  ],
  Okinawa: [
    { title: 'Shurijo Castle Park', description: 'Explore the historic castle park and learn about Ryukyu history. Check access and hours.', category: 'Sightseeing' },
    { title: 'Kokusai-dori', description: 'Browse Naha’s main shopping street and nearby side streets.', category: 'Sightseeing' },
    { title: 'Okinawa Prefectural Museum', description: 'Learn about Okinawan history and culture. Check current exhibits and hours.', category: 'Sightseeing' },
    { title: 'Naminoue Beach', description: 'Take a break by the water near central Naha. Check local conditions before swimming.', category: 'Sightseeing' },
    { title: 'Find a halal-friendly meal nearby', description: 'Search for nearby restaurants and confirm halal status directly with the venue.', category: 'Halal Food' },
    { title: 'Fukushu-en Chinese Garden', description: 'Take a relaxed walk through this traditional garden in central Naha.', category: 'Sightseeing' },
    { title: 'Senaga Island Umikaji Terrace', description: 'Enjoy sea views and browse the hillside shops. Check bus times and sunset conditions.', category: 'Sightseeing' },
    { title: 'Okinawa World and Gyokusendo Cave', description: 'Explore a large limestone cave and Okinawan cultural displays. Check tickets and travel time.', category: 'Sightseeing' },
    { title: 'Cape Manzamo coastal viewpoint', description: 'See dramatic coastal scenery and open sea views. Check weather and transport options.', category: 'Sightseeing' },
    { title: 'Makishi Public Market and Heiwa-dori', description: 'Browse Naha’s market lanes and ask vendors about ingredients before buying food.', category: 'Sightseeing' },
    { title: 'Find a quiet prayer break in Naha', description: 'Look up a nearby mosque or prayer space and confirm visitor access before going.', category: 'Prayer' },
  ],
  Hiroshima: [
    { title: 'Peace Memorial Park', description: 'Walk through the memorial grounds and reflect at the cenotaph.', category: 'Sightseeing' },
    { title: 'Atomic Bomb Dome', description: 'See the historic building beside the Motoyasu River.', category: 'Sightseeing' },
    { title: 'Hiroshima Peace Memorial Museum', description: 'Visit the museum and allow time for the exhibits. Check current hours.', category: 'Sightseeing' },
    { title: 'Shukkeien Garden', description: 'Take a quiet walk through this traditional Japanese garden.', category: 'Sightseeing' },
    { title: 'Find a halal-friendly meal nearby', description: 'Search for nearby restaurants and confirm halal status directly with the venue.', category: 'Halal Food' },
    { title: 'Hiroshima Castle and grounds', description: 'Explore the castle museum and surrounding park. Check current hours and admission.', category: 'Sightseeing' },
    { title: 'Hondori shopping arcade', description: 'Browse a lively covered shopping street near the Peace Memorial Park area.', category: 'Sightseeing' },
    { title: 'Miyajima and Itsukushima Shrine', description: 'Plan a day trip for island scenery and the famous shrine. Check ferry times and tide conditions.', category: 'Sightseeing' },
    { title: 'Motoyasu River evening walk', description: 'Take a gentle riverside stroll near the memorial park and city center.', category: 'Sightseeing' },
    { title: 'Mitaki-dera temple and forest walk', description: 'Visit a quieter hillside temple surrounded by greenery. Check access and walking conditions.', category: 'Sightseeing' },
    { title: 'Find a quiet prayer break in Hiroshima', description: 'Look up a nearby mosque or prayer space and confirm visitor access before going.', category: 'Prayer' },
  ],
  Fukuoka: [
    { title: 'Ohori Park', description: 'Walk around the lake and enjoy a quieter break in the city.', category: 'Sightseeing' },
    { title: 'Kushida Shrine', description: 'Visit one of Hakata’s best-known shrines and its historic grounds.', category: 'Sightseeing' },
    { title: 'Canal City Hakata', description: 'Browse the shops and restaurants in this large city-center complex.', category: 'Sightseeing' },
    { title: 'Fukuoka Tower', description: 'See the city and coastline from the observation deck. Check ticket prices.', category: 'Sightseeing' },
    { title: 'Find a halal-friendly meal nearby', description: 'Search for nearby restaurants and confirm halal status directly with the venue.', category: 'Halal Food' },
    { title: 'Dazaifu Tenmangu and approach street', description: 'Visit a major shrine and browse the traditional shops along the approach. Check current access.', category: 'Sightseeing' },
    { title: 'Momochi Seaside Park', description: 'Take a relaxed waterfront walk with views near Fukuoka Tower.', category: 'Sightseeing' },
    { title: 'Yanagibashi Rengo Market', description: 'Browse a compact local market and check ingredients with vendors before eating.', category: 'Sightseeing' },
    { title: 'Fukuoka Asian Art Museum', description: 'Explore modern and contemporary art from across Asia. Check current exhibitions.', category: 'Sightseeing' },
    { title: 'Nokonoshima Island Park', description: 'Plan a scenic island outing for gardens and sea views. Check ferry schedule and seasonal blooms.', category: 'Sightseeing' },
    { title: 'Find a quiet prayer break in Fukuoka', description: 'Look up a nearby mosque or prayer space and confirm visitor access before going.', category: 'Prayer' },
  ],
};

const WALKABLE_DESTINATION_AREAS: Record<string, DestinationPlace[][]> = {
  Tokyo: [
  [
    { title: 'Senso-ji Temple', description: 'Explore Tokyo’s best-known temple in Asakusa. Check current hours before visiting.', category: 'Sightseeing', latitude: 35.7148, longitude: 139.7967 },
    { title: 'Nakamise Shopping Street', description: 'Walk the historic shopping street leading to Senso-ji and browse local stalls.', category: 'Sightseeing', latitude: 35.7119, longitude: 139.7967 },
    { title: 'Asakusa Shrine', description: 'Visit the shrine beside Senso-ji and enjoy the quieter grounds.', category: 'Sightseeing', latitude: 35.7147, longitude: 139.7964 },
    { title: 'Sumida Park', description: 'Take a riverside walk and enjoy views toward Tokyo Skytree.', category: 'Sightseeing', latitude: 35.7115, longitude: 139.8015 },
    { title: 'Tokyo Skytree Town', description: 'Explore the Skytree area and its public shopping and dining spaces. Check observatory prices in advance.', category: 'Sightseeing', latitude: 35.7101, longitude: 139.8107 },
  ],
  [
    { title: 'Ueno Park', description: 'Walk through Ueno Park and choose a museum or garden that fits your interests.', category: 'Sightseeing', latitude: 35.7147, longitude: 139.7739 },
    { title: 'Tokyo National Museum', description: 'Explore Japanese art and history at the museum. Check current opening hours and admission.', category: 'Sightseeing', latitude: 35.7188, longitude: 139.7765 },
    { title: 'Ueno Toshogu Shrine', description: 'Visit the historic shrine and its landscaped grounds in Ueno Park.', category: 'Sightseeing', latitude: 35.7203, longitude: 139.7718 },
    { title: 'Ameyoko Shopping Street', description: 'Browse the lively market street between Ueno and Okachimachi stations.', category: 'Sightseeing', latitude: 35.7107, longitude: 139.7746 },
    { title: 'Yanaka Ginza', description: 'Wander a traditional shopping street and nearby old-Tokyo lanes.', category: 'Sightseeing', latitude: 35.7279, longitude: 139.7668 },
  ],
  [
    { title: 'Meiji Jingu', description: 'Take a peaceful walk through the forested approach to this major shrine.', category: 'Sightseeing', latitude: 35.6764, longitude: 139.6993 },
    { title: 'Takeshita Street', description: 'Explore Harajuku’s colorful shopping street and side lanes.', category: 'Sightseeing', latitude: 35.6716, longitude: 139.7030 },
    { title: 'Omotesando Avenue', description: 'Walk the tree-lined avenue and browse its architecture and shops.', category: 'Sightseeing', latitude: 35.6653, longitude: 139.7122 },
    { title: 'Yoyogi Park', description: 'Relax with an easy walk through one of Tokyo’s largest city parks.', category: 'Sightseeing', latitude: 35.6717, longitude: 139.6949 },
    { title: 'Shibuya Crossing', description: 'See the famous crossing and explore nearby pedestrian streets.', category: 'Sightseeing', latitude: 35.6595, longitude: 139.7005 },
  ],
  ],
  Osaka: [
    [
      { title: 'Dotonbori Canal', description: 'Walk the lively canal-side streets and see the Glico sign. Confirm ingredients before eating.', category: 'Sightseeing', latitude: 34.6687, longitude: 135.5013 },
      { title: 'Kuromon Ichiba Market', description: 'Browse Osaka’s popular market and ask vendors about ingredients and halal status.', category: 'Sightseeing', latitude: 34.6658, longitude: 135.5063 },
      { title: 'Namba Yasaka Shrine', description: 'Visit the distinctive lion-head shrine near Namba.', category: 'Sightseeing', latitude: 34.6595, longitude: 135.4959 },
      { title: 'Shinsaibashi-suji Shopping Street', description: 'Explore the covered shopping arcade in central Osaka.', category: 'Sightseeing', latitude: 34.6734, longitude: 135.5014 },
      { title: 'Hozenji Yokocho', description: 'Wander the atmospheric stone-paved alley near Dotonbori.', category: 'Sightseeing', latitude: 34.6687, longitude: 135.5023 },
    ],
    [
      { title: 'Osaka Castle', description: 'Visit the castle and check current museum hours and admission.', category: 'Sightseeing', latitude: 34.6873, longitude: 135.5262 },
      { title: 'Osaka Castle Park', description: 'Enjoy a walk through the spacious park surrounding the castle.', category: 'Sightseeing', latitude: 34.6846, longitude: 135.5259 },
      { title: 'Hokoku Shrine', description: 'Visit the shrine within Osaka Castle Park.', category: 'Sightseeing', latitude: 34.6823, longitude: 135.5266 },
      { title: 'Osaka Museum of History', description: 'Explore Osaka’s history near the castle park. Check current hours and admission.', category: 'Sightseeing', latitude: 34.6826, longitude: 135.5209 },
      { title: 'Nishinomaru Garden', description: 'Take a garden stroll with views of Osaka Castle. Check opening days and admission.', category: 'Sightseeing', latitude: 34.6853, longitude: 135.5217 },
    ],
    [
      { title: 'Tsutenkaku Tower', description: 'See the landmark tower in Osaka’s Shinsekai district. Check observatory hours and tickets.', category: 'Sightseeing', latitude: 34.6525, longitude: 135.5063 },
      { title: 'Shinsekai Market Streets', description: 'Explore the retro streets around Tsutenkaku and check food ingredients with vendors.', category: 'Sightseeing', latitude: 34.6524, longitude: 135.5062 },
      { title: 'Tennoji Park', description: 'Take a relaxing walk through the park beside Tennoji and Shinsekai.', category: 'Sightseeing', latitude: 34.6506, longitude: 135.5102 },
      { title: 'Shitennoji Temple', description: 'Visit one of Japan’s oldest Buddhist temples. Check current hours and admission.', category: 'Sightseeing', latitude: 34.6546, longitude: 135.5165 },
      { title: 'Abeno Harukas', description: 'Explore the Tennoji landmark and check observatory ticket details.', category: 'Sightseeing', latitude: 34.6461, longitude: 135.5133 },
    ],
  ],
  Kyoto: [
    [
      { title: 'Kiyomizu-dera', description: 'Visit the hillside temple and check current hours and admission.', category: 'Sightseeing', latitude: 34.9949, longitude: 135.7850 },
      { title: 'Sannenzaka', description: 'Walk the historic sloping lane lined with traditional shops.', category: 'Sightseeing', latitude: 34.9975, longitude: 135.7804 },
      { title: 'Yasaka Pagoda', description: 'See the landmark pagoda in the Higashiyama district.', category: 'Sightseeing', latitude: 34.9987, longitude: 135.7786 },
      { title: 'Yasaka Shrine', description: 'Visit the shrine at the edge of Gion and Maruyama Park.', category: 'Sightseeing', latitude: 35.0036, longitude: 135.7785 },
      { title: 'Maruyama Park', description: 'Take a relaxed stroll through this central Kyoto park.', category: 'Sightseeing', latitude: 35.0037, longitude: 135.7801 },
    ],
    [
      { title: 'Arashiyama Bamboo Grove', description: 'Walk through the bamboo grove and check local access conditions.', category: 'Sightseeing', latitude: 35.0170, longitude: 135.6713 },
      { title: 'Tenryu-ji Temple', description: 'Explore the temple garden; check current opening hours and admission.', category: 'Sightseeing', latitude: 35.0158, longitude: 135.6737 },
      { title: 'Togetsukyo Bridge', description: 'Enjoy riverside views from Arashiyama’s well-known bridge.', category: 'Sightseeing', latitude: 35.0136, longitude: 135.6777 },
      { title: 'Arashiyama Park Kameyama Area', description: 'Take a wooded park walk above the river and enjoy the viewpoints.', category: 'Sightseeing', latitude: 35.0133, longitude: 135.6712 },
      { title: 'Nonomiya Shrine', description: 'Visit the small shrine beside the bamboo grove.', category: 'Sightseeing', latitude: 35.0187, longitude: 135.6720 },
    ],
    [
      { title: 'Nishiki Market', description: 'Browse Kyoto’s central food market and ask vendors about ingredients.', category: 'Sightseeing', latitude: 35.0050, longitude: 135.7649 },
      { title: 'Nishiki Tenmangu Shrine', description: 'Visit this compact shrine at the eastern end of the market.', category: 'Sightseeing', latitude: 35.0037, longitude: 135.7681 },
      { title: 'Pontocho Alley', description: 'Explore the narrow dining lane beside the Kamo River.', category: 'Sightseeing', latitude: 35.0037, longitude: 135.7707 },
      { title: 'Gion Shirakawa', description: 'Walk the scenic canal-side streets in the Gion district.', category: 'Sightseeing', latitude: 35.0055, longitude: 135.7736 },
      { title: 'Kennin-ji Temple', description: 'Visit a historic Zen temple in Gion. Check current hours and admission.', category: 'Sightseeing', latitude: 35.0007, longitude: 135.7738 },
    ],
  ],
  Hiroshima: [
    [
      { title: 'Hiroshima Peace Memorial Park', description: 'Walk through the memorial grounds and reflect at the cenotaph.', category: 'Sightseeing', latitude: 34.3928, longitude: 132.4527 },
      { title: 'Atomic Bomb Dome', description: 'See the historic building beside the Motoyasu River.', category: 'Sightseeing', latitude: 34.3955, longitude: 132.4536 },
      { title: 'Hiroshima Peace Memorial Museum', description: 'Visit the museum and allow time for its exhibits. Check current hours.', category: 'Sightseeing', latitude: 34.3916, longitude: 132.4520 },
      { title: 'Children’s Peace Monument', description: 'Visit the memorial within Peace Memorial Park.', category: 'Sightseeing', latitude: 34.3954, longitude: 132.4528 },
      { title: 'Orizuru Tower', description: 'Explore the tower beside the Atomic Bomb Dome and check admission details.', category: 'Sightseeing', latitude: 34.3961, longitude: 132.4530 },
    ],
    [
      { title: 'Hiroshima Castle', description: 'Explore the castle grounds and check museum hours and admission.', category: 'Sightseeing', latitude: 34.4025, longitude: 132.4594 },
      { title: 'Hiroshima Gokoku Shrine', description: 'Visit the shrine within the Hiroshima Castle grounds.', category: 'Sightseeing', latitude: 34.4022, longitude: 132.4598 },
      { title: 'Hiroshima Museum of Art', description: 'Explore the collection and check current opening hours.', category: 'Sightseeing', latitude: 34.3987, longitude: 132.4597 },
      { title: 'Shukkei-en Garden', description: 'Take a quiet walk through this traditional landscape garden.', category: 'Sightseeing', latitude: 34.4005, longitude: 132.4660 },
      { title: 'Hiroshima Prefectural Art Museum', description: 'See the museum beside Shukkei-en and check current exhibitions.', category: 'Sightseeing', latitude: 34.4000, longitude: 132.4665 },
    ],
    [
      { title: 'Hondori Shopping Street', description: 'Browse the covered shopping arcade in central Hiroshima.', category: 'Sightseeing', latitude: 34.3925, longitude: 132.4577 },
      { title: 'Hiroshima Orizuru Tower Plaza', description: 'Explore the area around the Peace Park and check current venue access.', category: 'Sightseeing', latitude: 34.3961, longitude: 132.4530 },
      { title: 'Kamiyacho Shareo', description: 'Browse the underground shopping area beneath central Hiroshima.', category: 'Sightseeing', latitude: 34.3950, longitude: 132.4590 },
      { title: 'Fukuromachi Park', description: 'Take a short break in this small central-city park.', category: 'Sightseeing', latitude: 34.3901, longitude: 132.4571 },
      { title: 'Hiroshima City Museum of Contemporary Art (Hijiyama)', description: 'Explore contemporary art; check hours and allow extra time for the uphill walk.', category: 'Sightseeing', latitude: 34.3853, longitude: 132.4743 },
    ],
  ],
  Hokkaido: [
    [
      { title: 'Odori Park, Sapporo', description: 'Walk through the central green space and seasonal event grounds.', category: 'Sightseeing', latitude: 43.0606, longitude: 141.3508 },
      { title: 'Sapporo TV Tower', description: 'See the city from the tower at the east end of Odori Park. Check ticket details.', category: 'Sightseeing', latitude: 43.0611, longitude: 141.3564 },
      { title: 'Sapporo Clock Tower', description: 'Visit the historic city landmark and check current opening hours.', category: 'Sightseeing', latitude: 43.0625, longitude: 141.3536 },
      { title: 'Former Hokkaido Government Office', description: 'Explore the historic red-brick government building and its grounds.', category: 'Sightseeing', latitude: 43.0642, longitude: 141.3469 },
      { title: 'Tanukikoji Shopping Street', description: 'Browse the covered shopping arcade in central Sapporo.', category: 'Sightseeing', latitude: 43.0568, longitude: 141.3508 },
    ],
    [
      { title: 'Hokkaido Shrine', description: 'Visit Sapporo’s well-known shrine; check current visitor information.', category: 'Sightseeing', latitude: 43.0542, longitude: 141.3074 },
      { title: 'Maruyama Park, Sapporo', description: 'Enjoy a forested park walk beside Hokkaido Shrine.', category: 'Sightseeing', latitude: 43.0555, longitude: 141.3150 },
      { title: 'Maruyama Zoo', description: 'Visit the city zoo and check opening hours and admission.', category: 'Sightseeing', latitude: 43.0514, longitude: 141.3074 },
      { title: 'Hokkaido Museum of Modern Art', description: 'Explore the collection and check current exhibitions.', category: 'Sightseeing', latitude: 43.0586, longitude: 141.3323 },
      { title: 'Hassouan Tea House', description: 'See the historic tea house in Sapporo’s Nakajima Park; check access details.', category: 'Sightseeing', latitude: 43.0465, longitude: 141.3547 },
    ],
    [
      { title: 'Nijo Market, Sapporo', description: 'Browse the compact city market and ask vendors about ingredients.', category: 'Sightseeing', latitude: 43.0572, longitude: 141.3573 },
      { title: 'Sapporo Factory', description: 'Explore the historic brewery complex and its shops.', category: 'Sightseeing', latitude: 43.0662, longitude: 141.3624 },
      { title: 'Sapporo Beer Museum', description: 'Learn about Hokkaido’s brewing history and check tour options.', category: 'Sightseeing', latitude: 43.0716, longitude: 141.3680 },
      { title: 'Hokkaido University Botanic Garden', description: 'Take a garden walk near central Sapporo; check seasonal opening dates.', category: 'Sightseeing', latitude: 43.0615, longitude: 141.3420 },
      { title: 'Sapporo Stellar Place', description: 'Browse the shopping and dining complex beside Sapporo Station.', category: 'Sightseeing', latitude: 43.0687, longitude: 141.3508 },
    ],
  ],
  Nara: [
    [
      { title: 'Nara Park', description: 'Walk through the park and see its famous free-roaming deer.', category: 'Sightseeing', latitude: 34.6851, longitude: 135.8430 },
      { title: 'Todai-ji Temple', description: 'Visit the Great Buddha Hall. Check current opening hours and admission.', category: 'Sightseeing', latitude: 34.6890, longitude: 135.8398 },
      { title: 'Nara National Museum', description: 'Explore Buddhist art and local history. Check current exhibitions and hours.', category: 'Sightseeing', latitude: 34.6853, longitude: 135.8398 },
      { title: 'Kofuku-ji Temple', description: 'Visit the temple complex and its well-known pagoda. Check current access.', category: 'Sightseeing', latitude: 34.6833, longitude: 135.8328 },
      { title: 'Sarusawa Pond', description: 'Take a short walk around the pond near Kofuku-ji.', category: 'Sightseeing', latitude: 34.6813, longitude: 135.8328 },
    ],
    [
      { title: 'Kasuga Taisha', description: 'Explore the shrine and its lantern-lined paths in the forest.', category: 'Sightseeing', latitude: 34.6814, longitude: 135.8481 },
      { title: 'Manyo Botanical Garden', description: 'Walk through the garden beside Kasuga Taisha. Check seasonal opening details.', category: 'Sightseeing', latitude: 34.6818, longitude: 135.8472 },
      { title: 'Ukimido Pavilion', description: 'Enjoy the waterside pavilion in Nara Park.', category: 'Sightseeing', latitude: 34.6810, longitude: 135.8411 },
      { title: 'Mount Wakakusa Base', description: 'Enjoy park views near the foot of Mount Wakakusa; check trail access and weather.', category: 'Sightseeing', latitude: 34.6858, longitude: 135.8520 },
      { title: 'Nara Kasugano International Forum', description: 'See the traditional architecture and gardens near the park. Check visitor access.', category: 'Sightseeing', latitude: 34.6852, longitude: 135.8476 },
    ],
    [
      { title: 'Naramachi Historic District', description: 'Wander through the old merchant district and browse its small shops.', category: 'Sightseeing', latitude: 34.6768, longitude: 135.8323 },
      { title: 'Naramachi Koshi-no-Ie', description: 'Step inside a traditional merchant house and check visiting hours.', category: 'Sightseeing', latitude: 34.6753, longitude: 135.8316 },
      { title: 'Gangoji Temple', description: 'Visit this historic temple in the Naramachi area. Check current hours and admission.', category: 'Sightseeing', latitude: 34.6770, longitude: 135.8335 },
      { title: 'Naramachi Nigiwai-no-Ie', description: 'Explore a preserved traditional townhouse and check public opening hours.', category: 'Sightseeing', latitude: 34.6745, longitude: 135.8314 },
      { title: 'Nara Machi Museum', description: 'Browse local history displays in the old-town district; check opening hours.', category: 'Sightseeing', latitude: 34.6760, longitude: 135.8309 },
    ],
  ],
  Okinawa: [
    [
      { title: 'Kokusai-dori', description: 'Browse Naha’s main shopping street and nearby side streets.', category: 'Sightseeing', latitude: 26.2155, longitude: 127.6846 },
      { title: 'Makishi Public Market', description: 'Browse Naha’s market and ask vendors about ingredients before buying food.', category: 'Sightseeing', latitude: 26.2144, longitude: 127.6892 },
      { title: 'Heiwa-dori Shopping Street', description: 'Explore the covered shopping arcade branching off Kokusai-dori.', category: 'Sightseeing', latitude: 26.2145, longitude: 127.6878 },
      { title: 'Tsuboya Yachimun Street', description: 'Walk Naha’s pottery street and visit its traditional shops.', category: 'Sightseeing', latitude: 26.2124, longitude: 127.6920 },
      { title: 'Fukushu-en Chinese Garden', description: 'Take a relaxed walk through this traditional garden in central Naha.', category: 'Sightseeing', latitude: 26.2181, longitude: 127.6755 },
    ],
    [
      { title: 'Shurijo Castle Park', description: 'Explore the historic castle park and learn about Ryukyu history. Check current access and hours.', category: 'Sightseeing', latitude: 26.2170, longitude: 127.7195 },
      { title: 'Sonohyan-utaki Stone Gate', description: 'See the historic stone gate near Shurijo’s main entrance.', category: 'Sightseeing', latitude: 26.2173, longitude: 127.7186 },
      { title: 'Tamaudun Royal Mausoleum', description: 'Visit the Ryukyu royal mausoleum near Shurijo. Check opening details.', category: 'Sightseeing', latitude: 26.2186, longitude: 127.7178 },
      { title: 'Shurikinjocho Stone-paved Road', description: 'Walk a preserved section of a historic stone-paved lane near the castle.', category: 'Sightseeing', latitude: 26.2155, longitude: 127.7187 },
      { title: 'Kinjo Dam Park', description: 'Take a calm walk near the Shurijo area and check local park access.', category: 'Sightseeing', latitude: 26.2205, longitude: 127.7130 },
    ],
    [
      { title: 'Naminoue Shrine', description: 'Visit the clifftop shrine overlooking Naha’s waterfront.', category: 'Sightseeing', latitude: 26.2186, longitude: 127.6668 },
      { title: 'Naminoue Beach', description: 'Take a break by the water near central Naha. Check local conditions before swimming.', category: 'Sightseeing', latitude: 26.2181, longitude: 127.6657 },
      { title: 'Naha Port area', description: 'Explore the waterfront and check access before your visit.', category: 'Sightseeing', latitude: 26.2190, longitude: 127.6690 },
      { title: 'Tsushima-maru Memorial Museum', description: 'Learn local wartime history; check current opening hours.', category: 'Sightseeing', latitude: 26.2198, longitude: 127.6710 },
      { title: 'Naha City Museum of History', description: 'Explore Okinawan history in central Naha. Check current exhibitions and hours.', category: 'Sightseeing', latitude: 26.2148, longitude: 127.6790 },
    ],
  ],
  Fukuoka: [
    [
      { title: 'Kushida Shrine', description: 'Visit one of Hakata’s best-known shrines and its historic grounds.', category: 'Sightseeing', latitude: 33.5916, longitude: 130.4109 },
      { title: 'Hakata Machiya Folk Museum', description: 'Explore traditional Hakata life in preserved merchant buildings.', category: 'Sightseeing', latitude: 33.5925, longitude: 130.4117 },
      { title: 'Tochoji Temple', description: 'Visit the temple and its Great Buddha. Check current visitor access.', category: 'Sightseeing', latitude: 33.5955, longitude: 130.4145 },
      { title: 'Canal City Hakata', description: 'Browse the shops and restaurants in this large city-center complex.', category: 'Sightseeing', latitude: 33.5898, longitude: 130.4100 },
      { title: 'Hakata Riverain', description: 'Explore the riverside complex and nearby cultural venues.', category: 'Sightseeing', latitude: 33.5950, longitude: 130.4065 },
    ],
    [
      { title: 'Ohori Park', description: 'Walk around the lake and enjoy a quieter break in the city.', category: 'Sightseeing', latitude: 33.5850, longitude: 130.3763 },
      { title: 'Fukuoka Castle Ruins', description: 'Explore the castle remains and open grounds in Maizuru Park.', category: 'Sightseeing', latitude: 33.5855, longitude: 130.3850 },
      { title: 'Maizuru Park', description: 'Take a walk through the park beside the castle ruins.', category: 'Sightseeing', latitude: 33.5850, longitude: 130.3840 },
      { title: 'Fukuoka Art Museum', description: 'Explore the collection and check current exhibitions and hours.', category: 'Sightseeing', latitude: 33.5858, longitude: 130.3765 },
      { title: 'Japanese Garden at Ohori Park', description: 'Visit the traditional garden within the park. Check opening days and admission.', category: 'Sightseeing', latitude: 33.5818, longitude: 130.3780 },
    ],
    [
      { title: 'Tenjin Underground Mall', description: 'Browse the extensive underground shopping area in central Fukuoka.', category: 'Sightseeing', latitude: 33.5902, longitude: 130.3980 },
      { title: 'Kego Shrine', description: 'Visit this central shrine in the Tenjin district.', category: 'Sightseeing', latitude: 33.5882, longitude: 130.3985 },
      { title: 'ACROS Fukuoka Step Garden', description: 'Walk the terraced rooftop garden; check opening hours and access.', category: 'Sightseeing', latitude: 33.5914, longitude: 130.3987 },
      { title: 'Fukuoka Asian Art Museum', description: 'Explore modern and contemporary art from across Asia. Check current exhibitions.', category: 'Sightseeing', latitude: 33.5953, longitude: 130.4065 },
      { title: 'Nakasu Riverside', description: 'Take an easy walk along the river through central Fukuoka.', category: 'Sightseeing', latitude: 33.5926, longitude: 130.4054 },
    ],
  ],
};

const DEFAULT_PLACES = DESTINATION_PLACES.Tokyo;
let fallbackPlanSequence = 0;

const GENERIC_PLACES: DestinationPlace[] = [
  { title: 'Explore a well-known local landmark', description: 'Look up a popular landmark near your destination and check its hours before setting out.', category: 'Sightseeing' },
  { title: 'Take a walk through a local garden or park', description: 'Find a nearby public garden or park for a relaxed break.', category: 'Sightseeing' },
  { title: 'Find a halal-friendly meal nearby', description: 'Search for nearby restaurants and confirm halal status directly with the venue.', category: 'Halal Food' },
  { title: 'Browse the local shopping area', description: 'Look for a nearby shopping street or market and check its opening hours.', category: 'Sightseeing' },
  { title: 'Visit a local museum or cultural site', description: 'Check current exhibits, opening hours, and entry prices before visiting.', category: 'Sightseeing' },
];

function getLocation(options: ItineraryFallbackOptions, message: string): string {
  const knownCities = Object.keys(DESTINATION_PLACES);
  const searchedText = `${options.location ?? ''} ${message}`.toLowerCase();
  const knownCity = knownCities.find((city) => searchedText.includes(city.toLowerCase()));
  if (knownCity) return knownCity;
  return options.location?.split(',')[0].trim() || 'Japan';
}

function parseTime(value: string | undefined, defaultMinutes: number): number {
  const match = value?.match(/^(\d{1,2}):(\d{2})$/);
  if (!match) return defaultMinutes;
  const hours = Number(match[1]);
  const minutes = Number(match[2]);
  return hours <= 23 && minutes <= 59 ? hours * 60 + minutes : defaultMinutes;
}

function formatTime(totalMinutes: number): string {
  const safeMinutes = Math.min(23 * 60 + 59, Math.max(0, totalMinutes));
  return `${String(Math.floor(safeMinutes / 60)).padStart(2, '0')}:${String(safeMinutes % 60).padStart(2, '0')}`;
}

const INTEREST_KEYWORDS: Record<string, string[]> = {
  sightseeing: ['landmark', 'temple', 'shrine', 'castle', 'tower', 'view', 'sightseeing', 'park'],
  shopping: ['shopping', 'shop', 'market', 'arcade', 'street', 'browse', 'fashion'],
  'halal-friendly food': ['halal', 'meal', 'food', 'restaurant', 'market', 'ingredients'],
  'famous spots': ['famous', 'best-known', 'well-known', 'historic', 'major', 'iconic'],
  nature: ['park', 'garden', 'river', 'beach', 'forest', 'bamboo', 'coastal', 'island', 'scenic', 'greenery'],
  culture: ['museum', 'history', 'historic', 'cultural', 'traditional', 'temple', 'shrine', 'art'],
  'easy pace': ['quiet', 'relaxed', 'relax', 'gentle', 'easy', 'peaceful', 'garden', 'walk'],
};

function getInterestKeywords(interest: string): string[] {
  const normalized = interest.toLowerCase().trim();
  const knownKeywords = INTEREST_KEYWORDS[normalized] ?? [];
  const customKeywords = normalized.split(/[^a-z0-9\u3040-\u30ff\u3400-\u9fff]+/).filter((word) => word.length > 2);
  return [...new Set([...knownKeywords, ...customKeywords])];
}

export function createLocalItineraryFallback(
  message: string,
  options: ItineraryFallbackOptions = {},
): Activity[] {
  const location = getLocation(options, message);
  const locationSearch = (options.location ?? '').toLowerCase();
  const selectedLocations = Object.keys(DESTINATION_PLACES)
    .filter((item) => locationSearch.includes(item.toLowerCase()));
  const planLocations = selectedLocations.length > 1
    ? [...new Set(selectedLocations)]
    : [location];
  const places = DESTINATION_PLACES[location] ?? (location === 'Japan' ? DEFAULT_PLACES : GENERIC_PLACES);
  const lowerMessage = message.toLowerCase();
  const selectedInterests = options.interests?.length
    ? options.interests
    : ['Sightseeing', 'Halal-friendly food'];
  const rankedPlacesByLocation = new Map(planLocations.map((planLocation) => {
    const locationPlaces = DESTINATION_PLACES[planLocation] ?? places;
    const rankedPlaces = [...locationPlaces].sort((first, second) => {
      const score = (place: DestinationPlace) => {
        const searchable = `${place.title} ${place.description}`.toLowerCase();
        return selectedInterests.reduce((total, interest) => {
          const keywords = getInterestKeywords(interest);
          const matches = keywords.filter((keyword) => searchable.includes(keyword)).length;
          return total + Math.min(matches, 3);
        }, 0);
      };
      return score(second) - score(first);
    });
    return [planLocation, rankedPlaces] as const;
  }));
  const requestedDays = Number.isInteger(options.tripDays) && (options.tripDays ?? 0) > 0
    ? Math.min(options.tripDays ?? 1, 30)
    : 1;
  const walkingAreas = planLocations.length === 1
    ? WALKABLE_DESTINATION_AREAS[location]
    : undefined;
  const hasCuratedWalkingAreas = Boolean(walkingAreas?.length);
  const count = requestedDays * 5;
  const locationCounts = new Map<string, number>();
  const selectedPlaces = Array.from({ length: count }, (_, index) => {
    const dayNumber = Math.min(Math.floor(index * requestedDays / count) + 1, requestedDays);
    const locationIndex = Math.min(
      Math.floor((dayNumber - 1) * planLocations.length / requestedDays),
      planLocations.length - 1,
    );
    const activityLocation = planLocations[locationIndex];
    const rankedPlaces = hasCuratedWalkingAreas
      ? walkingAreas![(dayNumber - 1) % walkingAreas!.length]
      : rankedPlacesByLocation.get(activityLocation) ?? places;
    const locationCountKey = hasCuratedWalkingAreas
      ? `${activityLocation}:${dayNumber}`
      : activityLocation;
    const locationActivityIndex = locationCounts.get(locationCountKey) ?? 0;
    locationCounts.set(locationCountKey, locationActivityIndex + 1);
    return {
      place: hasCuratedWalkingAreas
        ? rankedPlaces[locationActivityIndex % rankedPlaces.length]
        : rankedPlaces[(locationActivityIndex + fallbackPlanSequence) % rankedPlaces.length],
      activityLocation,
      dayNumber,
    };
  });
  const lateStart = lowerMessage.includes('late start');
  const startTime = Math.max(
    parseTime(options.availableFrom, lateStart ? 11 * 60 : 9 * 60),
    lateStart ? 11 * 60 : 0,
  );
  const endTime = Math.max(startTime + 90, parseTime(options.availableUntil, 18 * 60));
  const planId = `${Date.now()}-${++fallbackPlanSequence}`;
  const dayCounts = new Map<number, number>();
  const activities = selectedPlaces.map(({ place, activityLocation, dayNumber }, index) => {
    const activityIndexForDay = dayCounts.get(dayNumber) ?? 0;
    dayCounts.set(dayNumber, activityIndexForDay + 1);
    const availableMinutes = Math.max(90, endTime - startTime);
    const slotsPerDay = Math.ceil(selectedPlaces.length / requestedDays);
    const slotSpacing = Math.floor(availableMinutes / slotsPerDay);
    const slotDuration = Math.max(30, Math.min(90, slotSpacing - 30));
    const slotStart = Math.min(startTime + activityIndexForDay * slotSpacing, endTime - slotDuration);
    const slotEnd = Math.min(slotStart + slotDuration, endTime);

    return {
      id: `sample-${activityLocation.toLowerCase()}-${planId}-${index + 1}`,
      title: place.title,
      description: place.description,
      category: place.category,
      timeRange: `${formatTime(slotStart)} - ${formatTime(Math.max(slotStart + 30, slotEnd))}`,
      costLabel: 'Check venue',
      costAmount: 0,
      locationName: place.latitude !== undefined && place.longitude !== undefined
        ? `${place.title}, ${activityLocation}, Japan`
        : `${activityLocation}, Japan`,
      ...(place.latitude === undefined ? {} : { latitude: place.latitude }),
      ...(place.longitude === undefined ? {} : { longitude: place.longitude }),
      dayNumber,
    };
  });

  return activities;
}

export function createLocalFallbackReply(location: string): string {
  const destination = getLocation({ location }, '');
  return `Here are some starter ideas for ${destination}. They aren’t live-checked, so double-check opening times, prices, and halal status before you go.`;
}
