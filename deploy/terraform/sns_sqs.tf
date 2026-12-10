# Eventos (ADR-04): SNS -> SQS con DLQ. El worker (backend/app/worker.py) publica el outbox en SNS y consume la cola.

resource "aws_sns_topic" "eventos" {
  name              = "${local.nombre}-eventos"
  kms_master_key_id = "alias/aws/sns"
}

resource "aws_sqs_queue" "auditoria_dlq" {
  name                      = "${local.nombre}-auditoria-dlq"
  message_retention_seconds = 1209600 # 14 dias para revisar fallos
  sqs_managed_sse_enabled   = true
}

resource "aws_sqs_queue" "auditoria" {
  name                       = "${local.nombre}-auditoria"
  visibility_timeout_seconds = 60
  message_retention_seconds  = 345600 # 4 dias
  receive_wait_time_seconds  = 20     # long polling
  sqs_managed_sse_enabled    = true
  redrive_policy = jsonencode({
    deadLetterTargetArn = aws_sqs_queue.auditoria_dlq.arn
    maxReceiveCount     = 5
  })
}

resource "aws_sqs_queue_policy" "auditoria" {
  queue_url = aws_sqs_queue.auditoria.id
  policy = jsonencode({
    Version = "2012-10-17"
    Statement = [{
      Effect    = "Allow"
      Principal = { Service = "sns.amazonaws.com" }
      Action    = "sqs:SendMessage"
      Resource  = aws_sqs_queue.auditoria.arn
      Condition = { ArnEquals = { "aws:SourceArn" = aws_sns_topic.eventos.arn } }
    }]
  })
}

resource "aws_sns_topic_subscription" "auditoria" {
  topic_arn            = aws_sns_topic.eventos.arn
  protocol             = "sqs"
  endpoint             = aws_sqs_queue.auditoria.arn
  raw_message_delivery = true
}
