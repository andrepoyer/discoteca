// Translations. The language follows the browser (Portuguese if it prefers Portuguese,
// English otherwise) and can be changed in Sync → Settings.
// To add a language: copy the `en` block, translate it and add it to LANGS.

export const LANGS = { en: 'English', pt: 'Português (Brasil)' };

export const CURRENCIES = ['USD', 'EUR', 'GBP', 'BRL', 'CAD', 'AUD', 'NZD', 'JPY', 'MXN', 'ARS', 'CLP', 'COP', 'SEK', 'NOK', 'DKK', 'CHF', 'PLN', 'CZK', 'ZAR'];

const plural = (n, one, many) => (Number(n) === 1 ? one : many);

const en = {
  'app.description': 'Your record collection, your way.',
  'app.serverError': 'Could not reach the server: {msg}',
  'app.loadError': 'Could not load the collection: {msg}',

  'nav.home': 'Discoteca, go to the collection',
  'nav.sections': 'Sections',
  'nav.collection': 'Collection',
  'nav.random': 'Random',
  'nav.stats': 'Stats',
  'nav.sync': 'Sync',
  'nav.login': 'Sign in',
  'pill.syncing': 'Syncing · {pct}%',
  'pill.details': 'Fetching details · {pct}%',

  'error.generic': 'Something went wrong.',
  'error.auth': 'Sign in to continue.',
  'error.no-password': 'The app password (APP_PASSWORD secret) is not set yet.',
  'error.bad-password': 'Wrong password.',
  'error.too-many-attempts': 'Too many wrong attempts. Wait 15 minutes and try again.',
  'error.not-found': 'Record not found.',

  'time.today': 'today',
  'time.yesterday': 'yesterday',
  'time.daysAgo': ({ n }) => `${n} days ago`,
  'time.monthsAgo': ({ n }) => plural(n, '1 month ago', `${n} months ago`),
  'time.yearsAgo': ({ n }) => plural(n, '1 year ago', `${n} years ago`),
  decade: ({ d, short }) => (d < 2000 ? `${short}s` : `${d}s`),

  'login.title': 'Sign in',
  'login.text': 'Your collection is protected. Enter the app password.',
  'login.password': 'Password',
  'login.submit': 'Sign in',
  'login.adminText': 'Stats, sync and editing are for the collection owners. Enter the password.',
  'login.back': '← Back to the collection',
  'login.noPasswordTitle': 'The password is not set yet',
  'login.noPasswordText':
    'Set the <code>APP_PASSWORD</code> secret (for example <code>npx wrangler secret put APP_PASSWORD</code>) and reload this page.',

  'count.records': ({ n }) => plural(n, '1 record', `${Number(n).toLocaleString(locale())} records`),
  'count.recordsOf': ({ n, total }) => `${plural(n, '1 record', `${Number(n).toLocaleString(locale())} records`)} of ${total}`,

  'sort.recent': 'Recently added',
  'sort.artist': 'Artist (A–Z)',
  'sort.title': 'Title (A–Z)',
  'sort.oldest': 'Year (oldest)',
  'sort.newest': 'Year (newest)',
  'sort.played': 'Most played',
  'sort.forgotten': 'Longest since played',
  'sort.shelf': 'Shelf and position',
  'sort.rating': 'Discogs rating',

  'filter.all': 'all',
  'filter.genre': 'Genre',
  'filter.style': 'Style',
  'filter.decade': 'Decade',
  'filter.format': 'Format',
  'filter.shelf': 'Shelf',
  'filter.tag': 'Tag',
  'filter.country': 'Country',
  'filter.folder': 'Folder',
  'toggle.favorites': '★ Favorites',
  'toggle.unplayed': 'Never played',
  'toggle.noshelf': 'No shelf',

  'col.searchLabel': 'Search the collection',
  'col.searchPlaceholder': 'Search artist, title, label, catalog no., tag…',
  'col.sortLabel': 'Sort',
  'col.viewLabel': 'View',
  'col.grid': 'Covers',
  'col.list': 'List',
  'col.clearFilters': 'Clear filters',
  'col.setupTitle': "Let's bring your records in",
  'col.setupText': 'Add your Discogs token to the server (the <code>DISCOGS_TOKEN</code> secret). The steps are on the Sync screen.',
  'col.setupButton': 'How to set it up',
  'col.importing': 'Importing your collection…',
  'col.emptyTitle': 'Your collection is still empty here',
  'col.emptyText': 'Import your records from Discogs. Nothing is changed there.',
  'col.emptyTextUser': 'Import the records of {user} from Discogs. Nothing is changed there.',
  'col.importButton': 'Import from Discogs',
  'col.emptyPublic': 'This collection is still empty.',
  'col.noMatchTitle': 'Nothing here',
  'col.noMatchText': 'No record matches these filters.',
  'col.th.artist': 'Artist',
  'col.th.title': 'Title',
  'col.th.year': 'Year',
  'col.th.label': 'Label',
  'col.th.shelf': 'Shelf',
  'col.th.plays': 'Plays',
  'card.favorite': 'Favorite',
  'card.plays': 'Times played',
  'card.shelf': 'Shelf',

  'folder.fallback': 'Folder {id}',
  'field.fallback': 'Field {id}',

  'detail.dialogLabel': 'Record details',
  'detail.close': 'Close',
  'detail.openError': 'Could not open this record: {msg}',
  'detail.coverAlt': 'Cover of {title}',
  'detail.noRating': 'not rated',
  'detail.neverPlayed': 'Not played here yet.',
  'detail.playedSummary': ({ n, when }) => `Played ${plural(n, 'once', `${n} times`)} · last ${when}`,
  'detail.noTracks': 'No tracks listed on Discogs.',
  'detail.side': 'Side {side}',
  'detail.otherRole': 'Other',
  'detail.company': 'Company',
  'detail.noPlays': 'No plays logged yet.',
  'detail.deletePlay': 'Delete this play',
  'detail.delete': 'Delete',
  'detail.playNow': '▶ Playing it now',
  'detail.openDiscogs': 'Open on Discogs ↗',
  'detail.tracksError': 'Could not fetch the tracks right now ({msg}). Try opening it again later.',
  'detail.tracks': 'Tracks',
  'detail.noDetails': 'No details available.',
  'detail.notSynced': 'Tracks not synced yet.',
  'copy.title': 'This copy',
  'detail.plays': 'Plays',
  'detail.pastPlayLabel': 'Date and time of an earlier play',
  'detail.pastPlayButton': 'Log at this date',
  'detail.credits': 'Credits',
  'detail.identifiers': 'Barcode and matrix',
  'detail.companies': 'Manufacturing and companies',
  'detail.releaseNotes': 'Release notes',
  'detail.videos': 'Videos ({n})',
  'detail.onDiscogs': 'On Discogs',
  'detail.have': ({ n }) => `${n} have it`,
  'detail.want': ({ n }) => `${n} want it`,
  'detail.avgRating': ({ avg, count }) => `average rating ${avg} (${count})`,
  'detail.forSale': ({ n }) => `${n} for sale ↗`,
  'detail.pickDateFirst': 'Pick the date and time first',
  'detail.playLogged': 'Play logged',
  'detail.enjoy': 'Enjoy the record! Logged.',

  'fact.format': 'Format',
  'fact.released': 'Released',
  'fact.added': 'In the collection since',
  'fact.folder': 'Folder',
  'fact.rating': 'Discogs rating',
  'fact.series': 'Series',

  'mine.title': 'My copy',
  'mine.favOn': '★ Favorite',
  'mine.favOff': '☆ Add to favorites',
  'mine.shelf': 'Shelf',
  'mine.shelfFromFolder': '{folder} (Discogs folder)',
  'mine.shelfPlaceholder': 'e.g. Living room shelf, box 2',
  'mine.position': 'Position',
  'mine.positionPlaceholder': 'e.g. 3rd row, #41',
  'mine.price': 'Price paid ({currency})',
  'mine.purchasedAt': 'Bought on',
  'mine.purchasedWhere': 'Bought at',
  'mine.purchasedWherePlaceholder': 'e.g. Saturday flea market',
  'mine.cleanedAt': 'Last cleaned',
  'mine.today': 'Today',
  'mine.tags': 'Tags',
  'mine.tagMore': 'one more…',
  'mine.tagPlaceholder': 'e.g. sunday, gift, rare',
  'mine.addTag': 'Add a tag',
  'mine.removeTag': 'Remove tag {tag}',
  'mine.notes': 'My notes',
  'mine.notesPlaceholder': 'Memories, favorite tracks, defects, who gave it to me…',
  'save.pending': 'edited…',
  'save.saving': 'saving…',
  'save.saved': 'saved ✓',
  'save.error': 'could not save: {msg}',
  'save.errorToast': 'Could not save: {msg}',

  'random.title': 'What should I play today?',
  'random.intro': 'Let the collection choose. The filters help match the mood of the day.',
  'random.any': 'any',
  'random.notPlayedFor': 'Not played for',
  'random.age.any': 'any time',
  'random.age.30': '30+ days',
  'random.age.90': '3+ months',
  'random.age.180': '6+ months',
  'random.age.365': '1+ year',
  'random.age.never': 'never played',
  'random.spin': 'Pick a record',
  'random.inPool': ({ n }) => `${n} records in the draw`,
  'random.noneMatch': 'No record matches these filters.',
  'random.isOn': 'It is on {shelf}',
  'random.noShelf': 'No shelf set yet',
  'random.lastPlayed': 'Last played {when}.',
  'random.neverLogged': "You haven't logged a play of this one yet.",
  'random.listen': "▶ I'll play this one",
  'random.another': 'Pick another',
  'random.details': 'Details',
  'random.pickedFrom': ({ n }) => `Picked from ${n} records.`,
  'random.importFirst': 'Import your collection first.',
  'random.goSync': 'Go to Sync',
  'random.logged': '✓ Logged. Enjoy!',

  'stats.title': 'Collection stats',
  'stats.intro': 'Click a bar to see those records in the collection.',
  'stats.emptyTitle': 'No numbers yet',
  'stats.emptyText': 'Import your collection to see the stats.',
  'stats.records': 'Records',
  'stats.artists': 'Artists',
  'stats.labels': 'Labels',
  'stats.plays': 'Plays',
  'stats.last30': ({ n }) => `${n} in the last 30 days`,
  'stats.neverPlayed': 'Never played',
  'stats.ofCollection': '{pct}% of the collection',
  'stats.spent': 'Spent',
  'stats.withPrice': ({ n }) => `on ${plural(n, '1 record with a price', `${n} records with a price`)}`,
  'stats.fillPrice': 'fill in "Price paid" on your records',
  'stats.discogsValue': 'Discogs value',
  'stats.valueRange': 'from {min} to {max}',
  'stats.organized': 'Organized',
  'stats.withShelf': '{n} of {total} with a shelf',
  'stats.byDecade': 'By decade',
  'stats.genres': 'Genres',
  'stats.styles': 'Styles',
  'stats.topArtists': 'Artists with the most records',
  'stats.labelsChart': 'Labels',
  'stats.countries': 'Countries',
  'stats.countryPending': ({ n }) => `Still fetching the country of ${n} records.`,
  'stats.formats': 'Formats',
  'stats.shelves': 'Shelves',
  'stats.addedByYear': 'Added to the collection',
  'stats.mostPlayed': 'Most played',
  'stats.playsByMonth': 'Plays by month',
  'stats.monthTitle': '{n} in {month}',
  'stats.recentlyPlayed': 'Recently played',
  'stats.more': '+ {n} more',

  'sync.title': 'Sync',
  'sync.intro': 'Brings your Discogs collection here. Repeat it whenever you like: only what changed is updated.',
  'sync.setupTitle': 'Connect to Discogs',
  'sync.setupStep1':
    'Go to <a href="https://www.discogs.com/settings/developers" target="_blank" rel="noopener noreferrer">discogs.com/settings/developers</a> and click <strong>Generate new token</strong>.',
  'sync.setupStep2': 'Store it as the <code>DISCOGS_TOKEN</code> secret of the server (for example <code>npx wrangler secret put DISCOGS_TOKEN</code>).',
  'sync.setupStep3': 'Come back and reload this page.',
  'sync.setupNote':
    'Running locally (<code>npm run dev</code>), the token goes in the <code>.dev.vars</code> file. Without a token it also works if your collection is public: set only <code>DISCOGS_USERNAME</code> in <code>wrangler.jsonc</code>. It is slower and has no estimated value.',
  'sync.collectionOf': '{user}’s collection',
  'sync.collection': 'Discogs collection',
  'sync.lastSync': 'Last synced {when} ({date}).',
  'sync.never': 'Not synced yet.',
  'sync.recordsHere': ({ n }) => `${n} records here.`,
  'sync.stepList': 'Collection list',
  'sync.stepDetails': 'Tracks, credits and country',
  'sync.done': 'done ✓',
  'sync.pageOf': 'page {page} of {pages}',
  'sync.nOfTotal': '{n} of {total}',
  'sync.etaMin': '~{n} min left',
  'sync.etaSoon': 'under 2 min',
  'sync.nothingPending': 'nothing pending',
  'sync.waiting': 'waiting',
  'sync.error': 'Error: {msg}',
  'sync.running': 'Syncing…',
  'sync.again': 'Sync again',
  'sync.import': 'Import my collection',
  'sync.missingDetails': ({ n }) => `${n} records still without tracks. Syncing again continues where it stopped.`,
  'sync.runningNote':
    'You can keep using the app meanwhile. Records show up as soon as the list is in. If you close the app, the sync pauses and continues where it stopped next time you open it.',
  'sync.howTitle': 'How it works',
  'sync.how1': 'Syncing <strong>only reads</strong> from Discogs: folders, records, condition, notes and custom fields. Nothing is changed there.',
  'sync.how2': ({ n }) => `Then it fetches tracks, credits, country and codes of each record, slowly, within the Discogs limit (${n} requests per minute).`,
  'sync.how3':
    'Your browser is what talks to Discogs, with your token, from your own internet address. The server only stores the result. The token is kept on the server and only handed to devices signed in with the password.',
  'sync.how4': 'After the first import, the app syncs by itself when you open it and the last sync is more than a day old.',
  'sync.how5':
    'What you note here (shelf, plays, price, tags, cleaning, notes) lives in the app database, not on Discogs. Your phone and computer see the same thing.',
  'sync.how6': 'Records you remove from your Discogs collection disappear from here on the next sync. Your notes about them stay in the database.',
  'sync.tokenOk': 'Discogs token set: private collection, custom fields and estimated value available.',
  'sync.tokenMissing': 'No token: public collections only, slower and without estimated value. Set <code>DISCOGS_TOKEN</code> to unlock everything.',
  'sync.notConfigured': 'Discogs is not set up yet.',
  'sync.attribution':
    'Data provided by <a href="https://www.discogs.com" target="_blank" rel="noopener noreferrer">Discogs</a>. This app is not affiliated with Discogs.',
  'sync.msg.account': 'Checking the account…',
  'sync.msg.folders': 'Reading folders and custom fields…',
  'sync.msg.collection': 'Reading the collection…',
  'sync.msg.page': 'Reading the collection (page {page} of {pages})…',
  'sync.msg.value': 'Fetching the estimated collection value…',
  'sync.msg.details': 'Fetching tracks and details ({done} of {total})…',
  'sync.msg.done': 'Collection synced.',
  'sync.toastDone': 'Collection synced',
  'sync.toastStopped': 'The sync stopped with an error. See the Sync screen.',
  'sync.toastOffline': 'Cannot reach the server. The sync continues next time you open the app.',

  'syncError.token-rejected': 'Discogs rejected the token. Check the DISCOGS_TOKEN secret.',
  'syncError.private': 'This collection is private. Use the token of the account that owns it in DISCOGS_TOKEN.',
  'syncError.user-not-found': 'User not found on Discogs. Check DISCOGS_USERNAME.',
  'syncError.discogs-unavailable': 'Discogs did not answer after several tries. Try again later.',
  'syncError.not-configured': 'Set DISCOGS_TOKEN (or DISCOGS_USERNAME) and try again.',

  'settings.title': 'Settings',
  'settings.language': 'Language',
  'settings.currency': 'Currency for prices',
  'settings.note': 'Saved on this device only.',
  'settings.saved': 'Saved',
  'settings.logout': 'Sign out on this device',

  'discogs.rateLimited': 'Discogs asked for a pause (too many requests)',
  'discogs.offline': 'no internet connection',
  'discogs.http': 'Discogs answered {status}',
};

const pt = {
  'app.description': 'Sua coleção de discos, do seu jeito.',
  'app.serverError': 'Não consegui falar com o servidor: {msg}',
  'app.loadError': 'Erro ao carregar a coleção: {msg}',

  'nav.home': 'Discoteca, ir para a coleção',
  'nav.sections': 'Seções',
  'nav.collection': 'Coleção',
  'nav.random': 'Sortear',
  'nav.stats': 'Números',
  'nav.sync': 'Sincronizar',
  'nav.login': 'Entrar',
  'pill.syncing': 'Sincronizando · {pct}%',
  'pill.details': 'Buscando detalhes · {pct}%',

  'error.generic': 'Algo deu errado.',
  'error.auth': 'Entre com a senha para continuar.',
  'error.no-password': 'A senha do app (segredo APP_PASSWORD) ainda não foi configurada.',
  'error.bad-password': 'Senha incorreta.',
  'error.too-many-attempts': 'Muitas tentativas erradas. Espere 15 minutos e tente de novo.',
  'error.not-found': 'Disco não encontrado.',

  'time.today': 'hoje',
  'time.yesterday': 'ontem',
  'time.daysAgo': ({ n }) => `há ${n} dias`,
  'time.monthsAgo': ({ n }) => plural(n, 'há 1 mês', `há ${n} meses`),
  'time.yearsAgo': ({ n }) => plural(n, 'há 1 ano', `há ${n} anos`),
  decade: ({ d, short }) => (d < 2000 ? `anos ${short}` : `anos ${d}`),

  'login.title': 'Entrar',
  'login.text': 'Sua coleção está protegida. Entre com a senha do app.',
  'login.password': 'Senha',
  'login.submit': 'Entrar',
  'login.adminText': 'Números, sincronização e edição são para os donos da coleção. Entre com a senha.',
  'login.back': '← Voltar para a coleção',
  'login.noPasswordTitle': 'Falta configurar a senha',
  'login.noPasswordText':
    'Configure o segredo <code>APP_PASSWORD</code> (por exemplo <code>npx wrangler secret put APP_PASSWORD</code>) e recarregue esta página.',

  'count.records': ({ n }) => plural(n, '1 disco', `${Number(n).toLocaleString('pt-BR')} discos`),
  'count.recordsOf': ({ n, total }) => `${plural(n, '1 disco', `${Number(n).toLocaleString('pt-BR')} discos`)} de ${total}`,

  'sort.recent': 'Adicionados recentemente',
  'sort.artist': 'Artista (A–Z)',
  'sort.title': 'Título (A–Z)',
  'sort.oldest': 'Ano (mais antigos)',
  'sort.newest': 'Ano (mais novos)',
  'sort.played': 'Mais ouvidos',
  'sort.forgotten': 'Há mais tempo sem ouvir',
  'sort.shelf': 'Estante e posição',
  'sort.rating': 'Nota no Discogs',

  'filter.all': 'todos',
  'filter.genre': 'Gênero',
  'filter.style': 'Estilo',
  'filter.decade': 'Década',
  'filter.format': 'Formato',
  'filter.shelf': 'Estante',
  'filter.tag': 'Tag',
  'filter.country': 'País',
  'filter.folder': 'Pasta',
  'toggle.favorites': '★ Favoritos',
  'toggle.unplayed': 'Nunca ouvidos',
  'toggle.noshelf': 'Sem estante',

  'col.searchLabel': 'Buscar na coleção',
  'col.searchPlaceholder': 'Buscar artista, título, gravadora, catálogo, tag…',
  'col.sortLabel': 'Ordenar',
  'col.viewLabel': 'Visualização',
  'col.grid': 'Capas',
  'col.list': 'Lista',
  'col.clearFilters': 'Limpar filtros',
  'col.setupTitle': 'Vamos trazer seus discos',
  'col.setupText': 'Configure seu token do Discogs no servidor (segredo <code>DISCOGS_TOKEN</code>). O passo a passo está na tela Sincronizar.',
  'col.setupButton': 'Ver como configurar',
  'col.importing': 'Importando sua coleção…',
  'col.emptyTitle': 'Sua coleção ainda está vazia aqui',
  'col.emptyText': 'Importe os discos do Discogs. Nada é alterado por lá.',
  'col.emptyTextUser': 'Importe os discos de {user} do Discogs. Nada é alterado por lá.',
  'col.importButton': 'Importar do Discogs',
  'col.emptyPublic': 'Esta coleção ainda está vazia.',
  'col.noMatchTitle': 'Nada por aqui',
  'col.noMatchText': 'Nenhum disco bate com esses filtros.',
  'col.th.artist': 'Artista',
  'col.th.title': 'Título',
  'col.th.year': 'Ano',
  'col.th.label': 'Gravadora',
  'col.th.shelf': 'Estante',
  'col.th.plays': 'Ouvido',
  'card.favorite': 'Favorito',
  'card.plays': 'Vezes ouvido',
  'card.shelf': 'Estante',

  'folder.fallback': 'Pasta {id}',
  'field.fallback': 'Campo {id}',
  'field.Media Condition': 'Estado do disco',
  'field.Sleeve Condition': 'Estado da capa',
  'field.Notes': 'Notas no Discogs',

  'ident.Barcode': 'Código de barras',
  'ident.Matrix / Runout': 'Matriz / runout',
  'ident.Label Code': 'Código do selo',
  'ident.Rights Society': 'Direitos autorais',
  'ident.Price Code': 'Código de preço',
  'ident.Mastering SID Code': 'SID de masterização',
  'ident.Mould SID Code': 'SID do molde',
  'ident.Other': 'Outro',

  'detail.dialogLabel': 'Detalhes do disco',
  'detail.close': 'Fechar',
  'detail.openError': 'Não consegui abrir este disco: {msg}',
  'detail.coverAlt': 'Capa de {title}',
  'detail.noRating': 'sem nota',
  'detail.neverPlayed': 'Ainda não ouvido por aqui.',
  'detail.playedSummary': ({ n, when }) => `Ouvido ${plural(n, '1 vez', `${n} vezes`)} · última ${when}`,
  'detail.noTracks': 'Sem faixas cadastradas no Discogs.',
  'detail.side': 'Lado {side}',
  'detail.otherRole': 'Outros',
  'detail.company': 'Empresa',
  'detail.noPlays': 'Nenhuma audição registrada ainda.',
  'detail.deletePlay': 'Apagar esta audição',
  'detail.delete': 'Apagar',
  'detail.playNow': '▶ Ouvi agora',
  'detail.openDiscogs': 'Abrir no Discogs ↗',
  'detail.tracksError': 'Não consegui buscar as faixas agora ({msg}). Tente abrir de novo mais tarde.',
  'detail.tracks': 'Faixas',
  'detail.noDetails': 'Sem detalhes disponíveis.',
  'detail.notSynced': 'Faixas ainda não sincronizadas.',
  'copy.title': 'Esta cópia',
  'detail.plays': 'Audições',
  'detail.pastPlayLabel': 'Data e hora de uma audição antiga',
  'detail.pastPlayButton': 'Registrar nesta data',
  'detail.credits': 'Créditos',
  'detail.identifiers': 'Código de barras e matriz',
  'detail.companies': 'Fabricação e empresas',
  'detail.releaseNotes': 'Notas do lançamento',
  'detail.videos': 'Vídeos ({n})',
  'detail.onDiscogs': 'No Discogs',
  'detail.have': ({ n }) => `${n} pessoas têm`,
  'detail.want': ({ n }) => `${n} querem`,
  'detail.avgRating': ({ avg, count }) => `nota média ${avg} (${count})`,
  'detail.forSale': ({ n }) => `${n} à venda ↗`,
  'detail.pickDateFirst': 'Escolha a data e a hora primeiro',
  'detail.playLogged': 'Audição registrada',
  'detail.enjoy': 'Boa audição! Registrado.',

  'fact.format': 'Formato',
  'fact.released': 'Lançamento',
  'fact.added': 'Na coleção desde',
  'fact.folder': 'Pasta',
  'fact.rating': 'Nota no Discogs',
  'fact.series': 'Série',

  'mine.title': 'Meus dados',
  'mine.favOn': '★ Favorito',
  'mine.favOff': '☆ Favoritar',
  'mine.shelf': 'Estante',
  'mine.shelfFromFolder': '{folder} (pasta no Discogs)',
  'mine.shelfPlaceholder': 'ex.: Estante da sala, caixa 2',
  'mine.position': 'Posição',
  'mine.positionPlaceholder': 'ex.: 3ª prateleira, nº 41',
  'mine.price': 'Quanto paguei ({currency})',
  'mine.purchasedAt': 'Quando comprei',
  'mine.purchasedWhere': 'Onde comprei',
  'mine.purchasedWherePlaceholder': 'ex.: Feira da Benedito Calixto',
  'mine.cleanedAt': 'Última limpeza',
  'mine.today': 'Hoje',
  'mine.tags': 'Tags',
  'mine.tagMore': 'mais uma…',
  'mine.tagPlaceholder': 'ex.: domingo, presente, raridade',
  'mine.addTag': 'Adicionar tag',
  'mine.removeTag': 'Remover tag {tag}',
  'mine.notes': 'Minhas notas',
  'mine.notesPlaceholder': 'Lembranças, faixas preferidas, defeitos, de quem ganhei…',
  'save.pending': 'alterado…',
  'save.saving': 'salvando…',
  'save.saved': 'salvo ✓',
  'save.error': 'erro ao salvar: {msg}',
  'save.errorToast': 'Erro ao salvar: {msg}',

  'random.title': 'O que tocar hoje?',
  'random.intro': 'Deixe a coleção escolher. Os filtros ajudam a acertar o humor do dia.',
  'random.any': 'qualquer',
  'random.notPlayedFor': 'Sem ouvir',
  'random.age.any': 'qualquer',
  'random.age.30': 'há 30+ dias',
  'random.age.90': 'há 3+ meses',
  'random.age.180': 'há 6+ meses',
  'random.age.365': 'há 1+ ano',
  'random.age.never': 'nunca ouvidos',
  'random.spin': 'Sortear um disco',
  'random.inPool': ({ n }) => `${n} discos no sorteio`,
  'random.noneMatch': 'Nenhum disco com esses filtros.',
  'random.isOn': 'Está em {shelf}',
  'random.noShelf': 'Sem estante definida ainda',
  'random.lastPlayed': 'Ouvido pela última vez {when}.',
  'random.neverLogged': 'Você ainda não registrou nenhuma audição dele.',
  'random.listen': '▶ Vou ouvir esse',
  'random.another': 'Sortear outro',
  'random.details': 'Detalhes',
  'random.pickedFrom': ({ n }) => `Sorteado entre ${n} discos.`,
  'random.importFirst': 'Importe sua coleção primeiro.',
  'random.goSync': 'Ir para Sincronizar',
  'random.logged': '✓ Registrado. Boa audição!',

  'stats.title': 'Números da coleção',
  'stats.intro': 'Clique numa barra para ver os discos na coleção.',
  'stats.emptyTitle': 'Ainda sem números',
  'stats.emptyText': 'Importe sua coleção para ver as estatísticas.',
  'stats.records': 'Discos',
  'stats.artists': 'Artistas',
  'stats.labels': 'Gravadoras',
  'stats.plays': 'Audições',
  'stats.last30': ({ n }) => `${n} nos últimos 30 dias`,
  'stats.neverPlayed': 'Nunca ouvidos',
  'stats.ofCollection': '{pct}% da coleção',
  'stats.spent': 'Investido',
  'stats.withPrice': ({ n }) => `em ${plural(n, '1 disco com preço', `${n} discos com preço`)}`,
  'stats.fillPrice': 'preencha "Quanto paguei" nos discos',
  'stats.discogsValue': 'Valor no Discogs',
  'stats.valueRange': 'de {min} a {max}',
  'stats.organized': 'Organização',
  'stats.withShelf': '{n} de {total} com estante',
  'stats.byDecade': 'Por década',
  'stats.genres': 'Gêneros',
  'stats.styles': 'Estilos',
  'stats.topArtists': 'Artistas com mais discos',
  'stats.labelsChart': 'Gravadoras',
  'stats.countries': 'Países',
  'stats.countryPending': ({ n }) => `Ainda buscando o país de ${n} discos.`,
  'stats.formats': 'Formatos',
  'stats.shelves': 'Estantes',
  'stats.addedByYear': 'Entraram na coleção',
  'stats.mostPlayed': 'Mais ouvidos',
  'stats.playsByMonth': 'Audições por mês',
  'stats.monthTitle': '{n} em {month}',
  'stats.recentlyPlayed': 'Ouvidos recentemente',
  'stats.more': '+ {n} outros',

  'sync.title': 'Sincronizar',
  'sync.intro': 'Traz sua coleção do Discogs para cá. Pode repetir quando quiser: só o que mudou é atualizado.',
  'sync.setupTitle': 'Configurar o acesso ao Discogs',
  'sync.setupStep1':
    'Entre em <a href="https://www.discogs.com/settings/developers" target="_blank" rel="noopener noreferrer">discogs.com/settings/developers</a> e clique em <strong>Generate new token</strong>.',
  'sync.setupStep2': 'Guarde o token no segredo <code>DISCOGS_TOKEN</code> do servidor (por exemplo <code>npx wrangler secret put DISCOGS_TOKEN</code>).',
  'sync.setupStep3': 'Volte aqui e recarregue a página.',
  'sync.setupNote':
    'Rodando no computador (<code>npm run dev</code>), o token vai no arquivo <code>.dev.vars</code>. Sem token também funciona se sua coleção for pública: preencha só <code>DISCOGS_USERNAME</code> em <code>wrangler.jsonc</code>. Fica mais lento e sem o valor estimado.',
  'sync.collectionOf': 'Coleção de {user}',
  'sync.collection': 'Coleção do Discogs',
  'sync.lastSync': 'Última sincronização {when} ({date}).',
  'sync.never': 'Ainda não sincronizada.',
  'sync.recordsHere': ({ n }) => `${n} discos aqui.`,
  'sync.stepList': 'Lista da coleção',
  'sync.stepDetails': 'Faixas, créditos e país',
  'sync.done': 'pronto ✓',
  'sync.pageOf': 'página {page} de {pages}',
  'sync.nOfTotal': '{n} de {total}',
  'sync.etaMin': '~{n} min restantes',
  'sync.etaSoon': 'menos de 2 min',
  'sync.nothingPending': 'nada pendente',
  'sync.waiting': 'aguardando',
  'sync.error': 'Erro: {msg}',
  'sync.running': 'Sincronizando…',
  'sync.again': 'Sincronizar de novo',
  'sync.import': 'Importar minha coleção',
  'sync.missingDetails': ({ n }) => `${n} discos ainda sem faixas. Sincronizar de novo continua de onde parou.`,
  'sync.runningNote':
    'Pode usar o app enquanto isso. Os discos aparecem assim que a lista termina. Se fechar o app, ela pausa e continua de onde parou na próxima vez que você abrir.',
  'sync.howTitle': 'Como funciona',
  'sync.how1': 'A sincronização <strong>só lê</strong> do Discogs: pastas, discos, estado, notas e campos personalizados. Nada é alterado lá.',
  'sync.how2': ({ n }) => `Depois busca faixas, créditos, país e códigos de cada disco, devagar, respeitando o limite do Discogs (${n} pedidos por minuto).`,
  'sync.how3':
    'Quem busca no Discogs é o seu navegador, com o seu token, pelo seu endereço de internet. O servidor só guarda o resultado. O token fica guardado no servidor e só é entregue a aparelhos que entraram com a senha.',
  'sync.how4': 'Depois da primeira importação, o app sincroniza sozinho quando você o abre e a última sincronização tem mais de um dia.',
  'sync.how5':
    'O que você anota aqui (estante, audições, preço, tags, limpeza, notas) fica no banco do app, e não no Discogs. Celular e computador veem o mesmo.',
  'sync.how6': 'Discos que você tirar da coleção no Discogs somem daqui na próxima sincronização. Suas anotações deles continuam guardadas no banco.',
  'sync.tokenOk': 'Token do Discogs configurado: coleção privada, campos personalizados e valor estimado disponíveis.',
  'sync.tokenMissing': 'Sem token: só coleções públicas, mais devagar e sem valor estimado. Configure <code>DISCOGS_TOKEN</code> para liberar tudo.',
  'sync.notConfigured': 'Discogs ainda não configurado.',
  'sync.attribution':
    'Dados fornecidos pelo <a href="https://www.discogs.com" target="_blank" rel="noopener noreferrer">Discogs</a>. Este app não tem ligação com o Discogs.',
  'sync.msg.account': 'Conferindo a conta…',
  'sync.msg.folders': 'Lendo pastas e campos personalizados…',
  'sync.msg.collection': 'Lendo a coleção…',
  'sync.msg.page': 'Lendo a coleção (página {page} de {pages})…',
  'sync.msg.value': 'Buscando o valor estimado da coleção…',
  'sync.msg.details': 'Buscando faixas e detalhes ({done} de {total})…',
  'sync.msg.done': 'Coleção sincronizada.',
  'sync.toastDone': 'Coleção sincronizada',
  'sync.toastStopped': 'A sincronização parou com erro. Veja a tela Sincronizar.',
  'sync.toastOffline': 'Sem conexão com o servidor. A sincronização continua quando você abrir o app de novo.',

  'syncError.token-rejected': 'O Discogs recusou o token. Confira o segredo DISCOGS_TOKEN.',
  'syncError.private': 'Essa coleção é privada. Use o token da própria conta em DISCOGS_TOKEN.',
  'syncError.user-not-found': 'Usuário não encontrado no Discogs. Confira DISCOGS_USERNAME.',
  'syncError.discogs-unavailable': 'O Discogs não respondeu depois de várias tentativas. Tente de novo mais tarde.',
  'syncError.not-configured': 'Configure DISCOGS_TOKEN (ou DISCOGS_USERNAME) e tente de novo.',

  'settings.title': 'Preferências',
  'settings.language': 'Idioma',
  'settings.currency': 'Moeda dos preços',
  'settings.note': 'Fica salvo só neste aparelho.',
  'settings.saved': 'Salvo',
  'settings.logout': 'Sair deste aparelho',

  'discogs.rateLimited': 'o Discogs pediu uma pausa por excesso de pedidos',
  'discogs.offline': 'sem conexão com a internet',
  'discogs.http': 'o Discogs respondeu {status}',
};

const DICT = { en, pt };

function read(key) {
  try {
    return localStorage.getItem(`discoteca:${key}`);
  } catch {
    return null;
  }
}

function write(key, value) {
  try {
    localStorage.setItem(`discoteca:${key}`, value);
  } catch {
    /* no local storage: the choice lasts until the page reloads */
  }
}

const browserLangs = () => (navigator.languages?.length ? navigator.languages : [navigator.language || 'en']);

function detectLang() {
  const saved = read('lang');
  if (saved && DICT[saved]) return saved;
  return browserLangs().some((l) => /^pt\b/i.test(l)) ? 'pt' : 'en';
}

export const lang = detectLang();

export function setLang(value) {
  if (!DICT[value]) return;
  write('lang', value);
  location.reload();
}

// Locale for dates and numbers: pt-BR, or the browser's own English variant (en-GB, en-AU...).
export function locale() {
  if (lang === 'pt') return 'pt-BR';
  const english = browserLangs().find((l) => /^en\b/i.test(l));
  return english || 'en-US';
}

const EURO = /^(de|fr|it|nl|fi|el|et|lv|lt|sk|sl|mt|ga|lb|hr)\b|-(DE|FR|ES|IT|NL|PT|AT|BE|FI|IE|GR|LU|SK|SI|EE|LV|LT|MT|CY|HR)$/;
const BY_REGION = {
  BR: 'BRL', GB: 'GBP', CA: 'CAD', AU: 'AUD', NZ: 'NZD', JP: 'JPY', MX: 'MXN', AR: 'ARS', CL: 'CLP',
  CO: 'COP', SE: 'SEK', NO: 'NOK', DK: 'DKK', CH: 'CHF', PL: 'PLN', CZ: 'CZK', ZA: 'ZAR',
};

function guessCurrency() {
  for (const l of browserLangs()) {
    const region = l.split('-')[1]?.toUpperCase();
    if (region && BY_REGION[region]) return BY_REGION[region];
    if (EURO.test(l)) return 'EUR';
    if (/^ja\b/i.test(l)) return 'JPY';
    if (/^sv\b/i.test(l)) return 'SEK';
    if (/^(nb|nn|no)\b/i.test(l)) return 'NOK';
    if (/^da\b/i.test(l)) return 'DKK';
    if (/^pl\b/i.test(l)) return 'PLN';
    if (/^cs\b/i.test(l)) return 'CZK';
    if (/^pt\b/i.test(l)) return 'BRL';
  }
  return 'USD';
}

export function currency() {
  const saved = read('currency');
  return saved && CURRENCIES.includes(saved) ? saved : guessCurrency();
}

export function setCurrency(value) {
  if (CURRENCIES.includes(value)) write('currency', value);
}

// t('key', { name: value }) → translated text with {name} filled in.
// Entries can also be functions, for plurals.
export function t(key, vars = {}) {
  const entry = DICT[lang][key] ?? DICT.en[key];
  if (entry == null) return key;
  if (typeof entry === 'function') return entry(vars);
  return entry.replace(/\{(\w+)\}/g, (m, name) => (vars[name] ?? m));
}
