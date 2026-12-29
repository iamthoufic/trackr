/** Working out which website a company's logo should come from. Only confident matches: a wrong logo is worse than initials. */

// "name|other name=domain"
const KNOWN = `
google|google cloud=google.com;microsoft=microsoft.com;amazon|amazon web services|aws=amazon.com;apple=apple.com;meta|facebook=meta.com;netflix=netflix.com
nvidia=nvidia.com;intel=intel.com;amd=amd.com;qualcomm=qualcomm.com;ibm=ibm.com;oracle=oracle.com;sap|sap labs=sap.com;cisco=cisco.com;dell|dell technologies=dell.com
hp=hp.com;hpe|hewlett packard enterprise=hpe.com;adobe=adobe.com;salesforce=salesforce.com;servicenow=servicenow.com;workday=workday.com;intuit=intuit.com;vmware=vmware.com;samsung=samsung.com;sony=sony.com
bosch=bosch.com;siemens=siemens.com;ericsson=ericsson.com;nokia=nokia.com;texas instruments=ti.com;arm=arm.com;broadcom=broadcom.com;micron=micron.com;tesla=tesla.com;spacex=spacex.com
stripe=stripe.com;paypal=paypal.com;visa=visa.com;mastercard=mastercard.com;american express|amex=americanexpress.com;goldman sachs=goldmansachs.com;jpmorgan|jp morgan|jpmorgan chase|jpmc=jpmorganchase.com;morgan stanley=morganstanley.com;barclays=barclays.com;deutsche bank=db.com;hsbc=hsbc.com;citi|citibank=citi.com;wells fargo=wellsfargo.com;bloomberg=bloomberg.com
accenture=accenture.com;deloitte=deloitte.com;pwc=pwc.com;ey|ernst young=ey.com;kpmg=kpmg.com;mckinsey|mckinsey company=www.mckinsey.com;bcg|boston consulting group=bcg.com;bain|bain company=bain.com;capgemini=capgemini.com;cognizant=cognizant.com
tcs|tata consultancy services=www.tcs.com;infosys=infosys.com;wipro=wipro.com;hcl|hcltech|hcl technologies=www.hcltech.com;tech mahindra=techmahindra.com;ltimindtree|ltm=ltm.com;mphasis=mphasis.com;persistent|persistent systems=persistent.com;zoho=zoho.com;freshworks=freshworks.com
flipkart=flipkart.com;swiggy=swiggy.com;zomato=zomato.com;paytm=paytm.com;phonepe=phonepe.com;razorpay=razorpay.com;cred=cred.club;ola=olacabs.com;meesho=meesho.com;myntra=myntra.com;groww=groww.in;zerodha=zerodha.com;postman=postman.com;browserstack=browserstack.com;reliance|jio=jio.com;byjus=byjus.com;unacademy=unacademy.com
airbnb=airbnb.com;uber=uber.com;lyft=lyft.com;doordash=doordash.com;spotify=spotify.com;x|twitter=x.com;linkedin=linkedin.com;pinterest=pinterest.com;snap|snapchat=snap.com;reddit=reddit.com;discord=discord.com;bytedance=bytedance.com;tiktok=tiktok.com;zoom=zoom.us;slack=slack.com
github=github.com;gitlab=gitlab.com;atlassian=atlassian.com;notion=notion.so;figma=figma.com;canva=canva.com;dropbox=dropbox.com;shopify=shopify.com;cloudflare=cloudflare.com;datadog=datadoghq.com;mongodb=mongodb.com;snowflake=snowflake.com;databricks=databricks.com;twilio=twilio.com;vercel=vercel.com;hubspot=hubspot.com
openai=openai.com;anthropic=anthropic.com;hugging face|huggingface=huggingface.co;mistral|mistral ai=mistral.ai;perplexity=perplexity.ai;palantir=palantir.com;scale ai=scale.com;booking com|booking=booking.com;expedia=expedia.com;walmart=walmart.com;target=target.com;ikea=ikea.com;nike=nike.com;unilever=unilever.com;nestle=nestle.com;philips=philips.com;airbus=airbus.com;boeing=boeing.com;bmw=bmwgroup.com;volvo=volvo.com;toyota=toyota.com`

const simplify = (name: string) =>
  name.toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g, ' ')
    .replace(/\b(inc|ltd|limited|pvt|private|llc|llp|corp|corporation|co|gmbh|plc|india)\b/g, ' ').replace(/\s+/g, ' ').trim()

const BY_NAME = new Map(KNOWN.trim().split(/[;\n]/).flatMap((row) => {
  const [names, domain] = row.split('=')
  return names.split('|').map((n) => [n.trim(), domain] as const)
}))

// Links here belong to a job board or form, not to the employer.
const NOT_EMPLOYERS = ['linkedin.com', 'lnkd.in', 'indeed.com', 'naukri.com', 'internshala.com', 'glassdoor.com', 'glassdoor.co.in', 'wellfound.com', 'angel.co',
  'unstop.com', 'instahyre.com', 'foundit.in', 'monster.com', 'ziprecruiter.com', 'dice.com', 'joinhandshake.com', 'simplyhired.com', 'cutshort.io', 'hirist.tech',
  'greenhouse.io', 'lever.co', 'ashbyhq.com', 'myworkdayjobs.com', 'myworkday.com', 'workday.com', 'smartrecruiters.com', 'icims.com', 'taleo.net', 'bamboohr.com', 'workable.com',
  'jobvite.com', 'successfactors.com', 'successfactors.eu', 'oraclecloud.com', 'zohorecruit.com', 'zohorecruit.in', 'freshteam.com', 'breezy.hr', 'recruitee.com', 'teamtailor.com', 'rippling.com',
  'personio.com', 'personio.de', 'google.com', 'forms.gle', 'notion.site', 'notion.so', 'airtable.com', 'typeform.com', 'microsoft.com', 'bit.ly', 'tinyurl.com', 't.co', 't.me', 'x.com', 'twitter.com', 'facebook.com', 'instagram.com', 'whatsapp.com', 'github.com', 'ycombinator.com', 'workatastartup.com']

/** "https://careers.acme.com/jobs/1" -> "acme.com"; empty when it isn't a usable public address. */
export function domainOf(raw: string): string {
  let host: string
  try {
    host = new URL(/^[a-z][a-z\d+.-]*:\/\//i.test(raw.trim()) ? raw.trim() : 'https://' + raw.trim()).hostname.toLowerCase()
  } catch { return '' }
  if (!/^([a-z0-9-]+\.)+[a-z][a-z0-9-]*$/.test(host)) return ''
  if (/\.(local|localhost|internal|test|invalid|example)$/.test(host)) return ''
  while (/^(www|careers?|jobs?|apply|hire|hiring|recruiting|talent)\.[^.]+\./.test(host)) host = host.slice(host.indexOf('.') + 1)
  return host
}

export function companyDomain(app: { company: string; website: string; link: string }): string {
  if (app.website) return domainOf(app.website)
  const known = BY_NAME.get(simplify(app.company))
  if (known) return known
  const host = app.link ? domainOf(app.link) : ''
  return NOT_EMPLOYERS.some((d) => host === d || host.endsWith('.' + d)) ? '' : host
}

/** A guess to offer, never to apply on its own. */
export function guessDomain(company: string): string {
  const s = simplify(company).replace(/ /g, '')
  return s.length > 2 ? s + '.com' : ''
}

export const companyKey = (name: string) => simplify(name) || name.trim().toLowerCase()
export const logoUrl = (domain: string) => `https://www.google.com/s2/favicons?domain=${encodeURIComponent(domain)}&sz=128`

export const MAX_LOGO = 40000
export const isUploadedLogo = (v: string) => v.length <= MAX_LOGO && /^data:image\/(png|webp|jpeg);base64,[A-Za-z0-9+/=]+$/.test(v)

/** Redraws the picture small, which also drops hidden details such as location and anything active inside an SVG. */
export async function readLogo(file: File): Promise<string> {
  if (!/^image\/(png|jpeg|webp|gif|svg\+xml|x-icon|vnd\.microsoft\.icon)$/.test(file.type)) throw new Error('Use a PNG, JPG, WebP, GIF or SVG picture.')
  if (file.size > 5e6) throw new Error('That picture is over 5 MB. Try a smaller one.')
  const data = await new Promise<string>((ok, no) => {
    const r = new FileReader()
    r.onload = () => ok(String(r.result))
    r.onerror = no
    r.readAsDataURL(file)
  })
  const img = new Image()
  img.src = data
  await img.decode().catch(() => { throw new Error('That picture couldn’t be read. Try another file.') })
  const w = img.naturalWidth || 128
  const h = img.naturalHeight || 128
  for (const size of [128, 96, 64]) {
    const canvas = document.createElement('canvas')
    const scale = size / Math.max(w, h)
    canvas.width = Math.max(1, Math.round(w * scale))
    canvas.height = Math.max(1, Math.round(h * scale))
    canvas.getContext('2d')!.drawImage(img, 0, 0, canvas.width, canvas.height)
    const out = canvas.toDataURL('image/webp', 0.9) // browsers without WebP give PNG
    if (isUploadedLogo(out)) return out
  }
  throw new Error('That picture is too detailed to use as a logo.')
}
