import { RULE_YEARS } from '@/jurisdictions/ie/rules'
import { euro, euroCents, percent } from '@/app/lib/format'
import styles from './HowItWorksPage.module.css'

const r2027 = RULE_YEARS.find((r) => r.year === 2027)!

const SOURCES = [
  {
    label: 'Dept of Finance, Budget 2027 tax policy changes',
    href: 'https://www.gov.ie/en/department-of-finance/publications/budget-2027-taxation-measures/',
  },
  {
    label: 'Dept of Social Protection, Budget 2027 rates',
    href: 'https://www.gov.ie/en/department-of-social-protection/publications/budget-2027/',
  },
  {
    label: 'DSP, how the State Pension (Contributory) rate is worked out',
    href: 'https://www.gov.ie/en/department-of-social-protection/publications/how-to-calculate-your-state-pension-contributory-rate/',
  },
  {
    label: 'Citizens Information, deferring your State Pension',
    href: 'https://www.citizensinformation.ie/en/social-welfare/older-and-retired-people/deferring-your-state-pension-contributory/',
  },
  {
    label: 'Revenue, tax relief limits on pension contributions',
    href: 'https://www.revenue.ie/en/jobs-and-pensions/pension/relief/tax-relief-limits.aspx',
  },
  {
    label: 'Revenue, retirement lump sums',
    href: 'https://www.revenue.ie/en/jobs-and-pensions/pension/private/retirement-lump-sums.aspx',
  },
  {
    label: 'Revenue Pensions Manual, chapter 28 (imputed distributions)',
    href: 'https://www.revenue.ie/en/tax-professionals/tdm/pensions/chapter-28.pdf',
  },
  {
    label: 'Revenue, USC rates and exemptions',
    href: 'https://www.revenue.ie/en/jobs-and-pensions/usc/standard-rates-thresholds.aspx',
  },
  {
    label: 'Automatic Enrolment Retirement Savings System Act 2024',
    href: 'https://revisedacts.lawreform.ie/eli/2024/act/20/revised/en/html',
  },
  {
    label: 'CSO Irish Life Tables No. 17',
    href: 'https://www.cso.ie/en/releasesandpublications/er/ilt/irishlifetablesno172015-2017/',
  },
]

export function HowItWorksPage() {
  const sp = r2027.statePension
  const it = r2027.incomeTax
  return (
    <article className={styles.page}>
      <header className={styles.header}>
        <h1>How the numbers work</h1>
        <p className={styles.lede}>
          Retirement Compass projects your household one year at a time, from now until the end of
          the plan. This page explains what it does, which Irish rules it uses and what it leaves
          out.
        </p>
      </header>

      <section className={styles.section}>
        <h2>The projection</h2>
        <p>
          Each year the plan pays your salaries and pension contributions, grows each pot, starts
          pensions when they are due, works out tax, and funds your spending. Results are shown in
          today's money: €100 in 2045 means what €100 buys now, given the inflation assumption.
        </p>
        <p>
          The headline uses steady returns, where every year earns the typical return for the
          investment mix. Markets do not behave like that, so the plan is also run against a
          thousand randomly generated market paths. The chance figure is the share of those paths
          where spending is covered every year, and the contours on the chart hold the middle 50%
          and 80% of outcomes.
        </p>
        <p>
          Returns are lognormal, with the typical return as the median and one market shock a year
          shared by all your investments. Inflation is fixed at the assumption you set.
        </p>
      </section>

      <section className={styles.section}>
        <h2>Irish rules used</h2>
        <p>
          Figures are for 2026 and for 2027 after Budget 2027 (announced 6 October 2026). Later
          years start from the 2027 figures and move with your assumptions: tax bands and credits
          with inflation unless you turn that off, and the State Pension with inflation plus any
          extra growth you set.
        </p>
        <dl className={styles.rules}>
          <div>
            <dt>Income tax</dt>
            <dd>
              20% up to {euro(it.band.single)} for a single person, {euro(it.band.marriedOneIncome)}{' '}
              for a married couple with one income, rising by up to{' '}
              {euro(it.band.marriedSecondIncomeMax)} with a second income; 40% above. Personal,
              employee and age credits. People 65 and over are exempt below{' '}
              {euro(it.exemption.single)} ({euro(it.exemption.married)} for a couple), with marginal
              relief above.
            </dd>
          </div>
          <div>
            <dt>USC</dt>
            <dd>
              Not charged below {euro(r2027.usc.exemptionThreshold)} or on the State Pension.
              Reduced rates from 70 on income up to {euro(r2027.usc.reduced.maxIncome)}. Not
              relieved by pension contributions.
            </dd>
          </div>
          <div>
            <dt>PRSI</dt>
            <dd>
              Class A on pay at the rate for each year (4.2% rising to 4.5% by October 2027). Since
              2024 it continues on pay from 66 until you claim the State Pension or reach 70. Class
              S on ARF withdrawals before 66. None on the State Pension or occupational pensions.
            </dd>
          </div>
          <div>
            <dt>State Pension (Contributory)</dt>
            <dd>
              {euroCents(sp.contributoryWeekly)} a week at the full rate from January 2027. Your
              share of the full rate is your paid contributions plus up to 20 years of credits and
              HomeCaring, divided by 40 years, with at least 10 paid years to qualify. Claiming
              later than 66 pays more: about {percent((sp.deferralFactors[70] ?? 1) - 1)} more at
              70. Includes the living alone increase, the over-80 increase and the increase for a
              qualified adult.
            </dd>
          </div>
          <div>
            <dt>Pension tax relief</dt>
            <dd>
              Personal contributions get income tax relief up to 15% to 40% of pay depending on age,
              on pay up to €115,000. Auto-enrolment gets a State top-up instead.
            </dd>
          </div>
          <div>
            <dt>Lump sums</dt>
            <dd>
              Up to 25% of a pot when you start drawing it. The first €200,000 over your lifetime is
              tax-free, the next €300,000 is taxed at 20%, and the rest as income.
            </dd>
          </div>
          <div>
            <dt>ARFs</dt>
            <dd>
              Pots move into an ARF after the lump sum. Revenue taxes an ARF as if at least 4% is
              withdrawn each year from the year after you turn 60, 5% from the year after you turn
              70, and 6% above €2 million. The plan always takes at least that much.
            </dd>
          </div>
          <div>
            <dt>Standard Fund Threshold</dt>
            <dd>
              €2.2m in 2026, rising by €200,000 a year to €2.8m in 2029, then with average pay. Any
              excess is taxed at 40%. Defined benefit pensions are valued with the current
              age-related factors; revised factors are due from 2027.
            </dd>
          </div>
          <div>
            <dt>Auto-enrolment</dt>
            <dd>
              My Future Fund contributions follow the Act: 1.5% each from you and your employer and
              0.5% from the State on pay up to €80,000, rising in 2029, 2032 and 2035 to 6%, 6% and
              2%. Paid out at 66.
            </dd>
          </div>
          <div>
            <dt>Life expectancy</dt>
            <dd>
              CSO Irish Life Tables No. 17, with death rates falling 2% a year to 2026 and 1.5% a
              year after that, in line with the CSO's long-term projection.
            </dd>
          </div>
        </dl>
      </section>

      <section className={styles.section}>
        <h2>How retirement spending is paid for</h2>
        <p>
          Spending starts when the first of you stops working. A partner who is still working pays
          towards it from their take-home pay. After that, each year the plan uses:
        </p>
        <ol className={styles.steps}>
          <li>State Pension, defined benefit pensions and any part-time earnings.</li>
          <li>The minimum ARF withdrawal Revenue expects.</li>
          <li>More from ARFs, up to the top of the 20% tax band, shared between partners.</li>
          <li>Savings, which are not taxed again when spent.</li>
          <li>More from ARFs at the higher rate.</li>
        </ol>
        <p>
          If all of that falls short, the gap shows as spending not covered. Anything left over from
          compulsory withdrawals goes into savings.
        </p>
      </section>

      <section className={styles.section}>
        <h2>Couples</h2>
        <p>
          Married couples and civil partners are taxed jointly; other couples are taxed as
          individuals. When one partner reaches their plan-to age, the plan assumes they have died:
          a spouse inherits their ARF tax-free, defined benefit pensions pay the spouse's share, the
          State Pension stops, and spending drops to the survivor share you chose. An unmarried
          partner inheriting an ARF is assumed to lose 40% to tax.
        </p>
      </section>

      <section className={styles.section}>
        <h2>What it leaves out</h2>
        <ul className={styles.list}>
          <li>
            The yearly-average method for the State Pension, which DSP still uses alongside the
            total contributions method for people drawing it before 2034. Where it gives more, your
            actual pension will be higher.
          </li>
          <li>
            The means-tested State Pension (Non-Contributory), Widow's Pension and other social
            welfare payments.
          </li>
          <li>Increases for children, the medical card USC rate and the PRSI tapered credit.</li>
          <li>Buying an annuity, and pensions from other countries.</li>
          <li>Your home, mortgage, rent and property income.</li>
          <li>
            Deemed disposal and capital gains tax on investments, which are simplified to a yearly
            tax on growth.
          </li>
          <li>Future changes to tax or pension law beyond what has been announced.</li>
        </ul>
      </section>

      <section className={styles.section}>
        <h2>Your data</h2>
        <p>
          There is no account and nothing is sent to a server. Plans are saved in this browser's
          local storage. A share link carries the plan inside the link itself, after the # sign,
          which browsers do not send to websites; anyone you give the link to can see the figures.
        </p>
      </section>

      <section className={styles.section}>
        <h2>Not financial advice</h2>
        <p>
          This is a planning tool to help you understand your options. It does not know your full
          circumstances and does not recommend products. Before acting, check your figures with your
          pension provider and consider talking to a financial adviser regulated by the Central Bank
          of Ireland.
        </p>
      </section>

      <section className={styles.section}>
        <h2>Sources</h2>
        <ul className={styles.list}>
          {SOURCES.map((s) => (
            <li key={s.href}>
              <a href={s.href} target="_blank" rel="noreferrer">
                {s.label}
              </a>
            </li>
          ))}
        </ul>
      </section>
    </article>
  )
}
