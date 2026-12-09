# ALB (ADR-02): solo recibe trafico de CloudFront (lista de prefijos en el SG) y con el header secreto.
# Una regla admite como maximo 5 valores de condicion: 1 del header + hasta 4 rutas por regla.

locals {
  reglas_alb = flatten([
    for svc_idx, svc in keys(var.servicios) : [
      for grupo_idx, rutas in chunklist(var.servicios[svc].rutas, 4) : {
        clave     = "${svc}-${grupo_idx}"
        servicio  = svc
        rutas     = rutas
        prioridad = 10 + svc_idx * 10 + grupo_idx
      }
    ]
  ])
}

resource "aws_lb" "principal" {
  name                       = "${local.nombre}-alb"
  load_balancer_type         = "application"
  internal                   = false
  security_groups            = [aws_security_group.alb.id]
  subnets                    = aws_subnet.publica[*].id
  drop_invalid_header_fields = true
  idle_timeout               = 60
}

resource "aws_lb_target_group" "servicio" {
  for_each    = var.servicios
  name        = "${local.nombre}-${substr(each.key, 0, 10)}"
  port        = 8000
  protocol    = "HTTP"
  target_type = "ip"
  vpc_id      = aws_vpc.principal.id

  deregistration_delay = 15

  health_check {
    path                = "/health/live"
    matcher             = "200"
    interval            = 15
    timeout             = 5
    healthy_threshold   = 2
    unhealthy_threshold = 3
  }
}

resource "aws_lb_listener" "http" {
  load_balancer_arn = aws_lb.principal.arn
  port              = 80
  protocol          = "HTTP"

  default_action {
    type = "fixed-response"
    fixed_response {
      content_type = "application/json"
      message_body = "{\"error\":\"acceso_denegado\"}"
      status_code  = "403"
    }
  }
}

resource "aws_lb_listener_rule" "servicio" {
  for_each     = { for r in local.reglas_alb : r.clave => r }
  listener_arn = aws_lb_listener.http.arn
  priority     = each.value.prioridad

  action {
    type             = "forward"
    target_group_arn = aws_lb_target_group.servicio[each.value.servicio].arn
  }

  condition {
    http_header {
      http_header_name = "X-Origin-Verify"
      values           = [random_password.origen.result]
    }
  }

  condition {
    path_pattern {
      values = each.value.rutas
    }
  }
}

# /api/health* (por CloudFront) llega como /health*: lo responde identidad para el smoke test publico.
resource "aws_lb_listener_rule" "health" {
  listener_arn = aws_lb_listener.http.arn
  priority     = 5

  action {
    type             = "forward"
    target_group_arn = aws_lb_target_group.servicio["identidad"].arn
  }

  condition {
    http_header {
      http_header_name = "X-Origin-Verify"
      values           = [random_password.origen.result]
    }
  }

  condition {
    path_pattern {
      values = ["/health", "/health/*"]
    }
  }
}
