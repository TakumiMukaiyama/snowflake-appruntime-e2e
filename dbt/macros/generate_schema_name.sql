{#- dbt の既定では <target のスキーマ>_<+schema> になり、アプリケーションに環境変数で渡すスキーマ名と合わないため、+schema をそのまま使う -#}
{% macro generate_schema_name(custom_schema_name, node) -%}
    {%- if custom_schema_name is none -%}
        {{ target.schema }}
    {%- else -%}
        {{ custom_schema_name | trim }}
    {%- endif -%}
{%- endmacro %}
