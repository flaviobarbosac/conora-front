import { Navigate, useParams } from 'react-router-dom'
import { PageHeader } from '../components/PageHeader'
import { YoutubeEmbed } from '../components/YoutubeEmbed'
import { helpTutorialBySlug } from '../lib/helpTutorials'
import help from './HelpPage.module.css'
import styles from './pageStyles'

export function HelpTutorialPage() {
  const { slug } = useParams<{ slug: string }>()
  const tutorial = helpTutorialBySlug(slug)

  if (!tutorial) {
    return <Navigate to="/ajuda" replace />
  }

  return (
    <div className={styles.page}>
      <PageHeader
        title={tutorial.title}
        backTo={{ to: `/ajuda#${tutorial.moduleKey}`, label: '← Central de ajuda' }}
      />
      <section className={styles.section}>
        <p className={help.lead}>{tutorial.blurb}</p>
        <YoutubeEmbed video={tutorial.videoId} title={tutorial.title} aspect="portrait" />
      </section>
    </div>
  )
}
