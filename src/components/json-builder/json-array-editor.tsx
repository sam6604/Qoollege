"use client";

import React from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Card, CardContent } from "@/components/ui/card";
import { Plus, Trash2 } from "lucide-react";
import { JsonBuilder } from "@/components/json-builder/json-builder";

type ArrayItemType = "text" | "number" | "boolean" | "object";

interface JsonArrayEditorProps {
  value: any[];
  onChange: (newValue: any[]) => void;
}

export const JsonArrayEditor: React.FC<JsonArrayEditorProps> = ({
  value,
  onChange,
}) => {
  const [itemType, setItemType] = React.useState<ArrayItemType>("text");

  const handleAddItem = () => {
    let newItem: any;
    switch (itemType) {
      case "number":
        newItem = 0;
        break;
      case "boolean":
        newItem = false;
        break;
      case "object":
        newItem = {};
        break;
      case "text":
      default:
        newItem = "";
        break;
    }
    onChange([...value, newItem]);
  };

  const handleItemChange = (index: number, itemValue: any) => {
    const newArray = [...value];
    newArray[index] = itemValue;
    onChange(newArray);
  };

  const handleItemDelete = (index: number) => {
    const newArray = value.filter((_, i) => i !== index);
    onChange(newArray);
  };

  const renderItemInput = (item: any, index: number) => {
    const itemType = Array.isArray(item) ? "array" : typeof item;
    switch (itemType) {
      case "number":
        return (
          <Input
            type="number"
            value={item}
            onChange={(e) => handleItemChange(index, Number(e.target.value))}
            className="w-full"
          />
        );
      case "boolean":
        return (
          <Switch
            checked={item}
            onCheckedChange={(checked) => handleItemChange(index, checked)}
          />
        );
      case "object":
        return (
          <JsonBuilder
            value={item}
            onChange={(newValue) => handleItemChange(index, newValue)}
          />
        );
      case "string":
      default:
        return (
          <Input
            type="text"
            value={item}
            onChange={(e) => handleItemChange(index, e.target.value)}
            className="w-full"
          />
        );
    }
  };

  return (
    <Card className="bg-slate-50 dark:bg-slate-900 p-2">
      <CardContent className="p-2 space-y-2">
        <div className="flex items-center gap-2">
          <Select
            value={itemType}
            onValueChange={(v) => setItemType(v as ArrayItemType)}
          >
            <SelectTrigger className="w-[150px]">
              <SelectValue placeholder="Select item type" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="text">Text</SelectItem>
              <SelectItem value="number">Number</SelectItem>
              <SelectItem value="boolean">Yes/No</SelectItem>
              <SelectItem value="object">Collection</SelectItem>
            </SelectContent>
          </Select>
          <Button
            size="sm"
            onClick={handleAddItem}
            className="flex items-center gap-1"
          >
            <Plus className="h-4 w-4" /> Add Item
          </Button>
        </div>
        <div className="space-y-2">
          {value.map((item, index) => (
            <div
              key={index}
              className="flex items-start gap-2 p-2 border rounded-md bg-background"
            >
              <div className="flex-grow">{renderItemInput(item, index)}</div>
              <Button
                variant="ghost"
                size="icon"
                onClick={() => handleItemDelete(index)}
              >
                <Trash2 className="h-4 w-4 text-red-500" />
              </Button>
            </div>
          ))}
        </div>
      </CardContent>
    </Card>
  );
};
