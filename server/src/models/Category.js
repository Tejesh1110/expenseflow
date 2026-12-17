import mongoose from 'mongoose';

const categorySchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    name: {
      type: String,
      required: [true, 'Category name is required'],
      trim: true,
      minlength: [1, 'Category name is required'],
      maxlength: [50, 'Category name must not exceed 50 characters'],
    },
    nameLower: {
      type: String,
      required: true,
      lowercase: true,
      trim: true,
    },
    type: {
      type: String,
      enum: ['income', 'expense'],
      required: [true, 'Category type is required'],
    },
    color: {
      type: String,
      required: true,
      default: '#6366f1',
      match: [/^#[0-9a-fA-F]{6}$/, 'Color must be a valid hex code'],
    },
    icon: {
      type: String,
      required: true,
      default: 'tag',
      trim: true,
      maxlength: 30,
    },
    isDefault: {
      type: Boolean,
      default: false,
    },
  },
  {
    timestamps: true,
  }
);

categorySchema.pre('validate', function normalizeName(next) {
  if (this.name) {
    this.nameLower = this.name.trim().toLowerCase();
  }
  next();
});

categorySchema.index({ user: 1, type: 1, nameLower: 1 }, { unique: true });

const Category = mongoose.model('Category', categorySchema);
export default Category;
