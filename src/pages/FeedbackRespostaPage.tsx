import { Navigate, useParams } from 'react-router-dom'

export function FeedbackRespostaPage() {
  const { id } = useParams()
  return <Navigate to={id ? `/feedbacks?aberto=${id}` : '/feedbacks'} replace />
}
