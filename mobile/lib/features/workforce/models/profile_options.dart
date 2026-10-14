/// Słowniki wizytówki wykonawcy wspólne dla onboardingu i edycji profilu.
const performerTypes = {
  'musician': 'Muzyk / instrumentalista',
  'vocalist': 'Wokalista',
  'conductor': 'Dyrygent',
  'actor': 'Aktor / narrator',
  'technician': 'Technika / produkcja',
};

typedef VisibilityOption = ({String label, String description});

const profileVisibilityOptions = <String, VisibilityOption>{
  'public': (
    label: 'Publiczny',
    description: 'Organizatorzy znajdą Cię w wyszukiwarce wykonawców po instrumencie i mieście.',
  ),
  'organizations': (
    label: 'Tylko dla organizacji',
    description: 'Profil widzą wyłącznie organizacje korzystające z Group Admin.',
  ),
  'private': (
    label: 'Prywatny',
    description: 'Nie pojawiasz się w wyszukiwarce. Widzą Cię organizacje, z którymi już współpracujesz.',
  ),
};

List<String> splitInstruments(String raw) =>
    raw.split(',').map((item) => item.trim()).where((item) => item.isNotEmpty).toList();
