package common

import (
	"bytes"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"reflect"
	"strings"
)

func Unmarshal(data []byte, v any) error {
	return jsonUnmarshalErrorStyle(json.Unmarshal(data, v), v)
}

func UnmarshalJsonStr(data string, v any) error {
	return jsonUnmarshalErrorStyle(json.Unmarshal(StringToByteSlice(data), v), v)
}

func DecodeJson(reader io.Reader, v any) error {
	return jsonUnmarshalErrorStyle(json.NewDecoder(reader).Decode(v), v)
}

func jsonUnmarshalErrorStyle(err error, v any) error {
	if err == nil {
		return nil
	}
	var typeErr *json.UnmarshalTypeError
	if errors.As(err, &typeErr) {
		field := typeErr.Field
		if structName := typeNameOf(v); structName != "" && strings.HasPrefix(field, structName+".") {
			field = strings.TrimPrefix(field, structName+".")
		}
		if field == "" {
			field = "request body"
		}
		return fmt.Errorf("field %s has an invalid value type: expected %s, got %s", field, typeErr.Type, typeErr.Value)
	}
	var syntaxErr *json.SyntaxError
	if errors.As(err, &syntaxErr) {
		return fmt.Errorf("malformed JSON request body: %s", err.Error())
	}
	return err
}

func typeNameOf(v any) string {
	t := reflect.TypeOf(v)
	for t != nil && t.Kind() == reflect.Ptr {
		t = t.Elem()
	}
	if t == nil {
		return ""
	}
	return t.Name()
}

func Marshal(v any) ([]byte, error) {
	return json.Marshal(v)
}

func GetJsonType(data json.RawMessage) string {
	trimmed := bytes.TrimSpace(data)
	if len(trimmed) == 0 {
		return "unknown"
	}
	firstChar := trimmed[0]
	switch firstChar {
	case '{':
		return "object"
	case '[':
		return "array"
	case '"':
		return "string"
	case 't', 'f':
		return "boolean"
	case 'n':
		return "null"
	default:
		return "number"
	}
}
